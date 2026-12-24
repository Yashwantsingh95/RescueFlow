const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Notification = require('../models/Notification');
const { getJwtSecret } = require('../middleware/authMiddleware');

let io = null;

function initSocketServer(httpServer, allowedOrigins = []) {
  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length ? allowedOrigins : true,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH']
    }
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = jwt.verify(token, getJwtSecret());
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }

    // Join rescue specific tracking channel (only authorized participants)
    socket.on('join:rescue', async (rescueId) => {
      if (!rescueId || !socket.userId) return;
      try {
        const Rescue = require('../models/Rescue');
        const Donation = require('../models/Donation');
        const mongoose = require('mongoose');
        if (!mongoose.Types.ObjectId.isValid(rescueId)) return;

        const uid = socket.userId.toString();
        let allowed = false;
        const rescue = await Rescue.findById(rescueId).populate('shelterId', 'userId').populate('driverId', 'userId');
        if (rescue) {
          allowed =
            rescue.donorId?.toString() === uid ||
            rescue.shelterId?.userId?.toString() === uid ||
            rescue.driverId?.userId?.toString() === uid;
        } else {
          const donation = await Donation.findById(rescueId).populate('shelterId', 'userId').populate('driverId', 'userId');
          if (donation) {
            allowed =
              donation.donorId?.toString() === uid ||
              donation.shelterId?.userId?.toString() === uid ||
              donation.driverId?.userId?.toString() === uid;
          }
        }
        if (allowed) {
          socket.join(`rescue:${rescueId}`);
        }
      } catch (err) {
        console.warn('[Socket Room] Join denied:', err.message);
      }
    });

    socket.on('leave:rescue', (rescueId) => {
      if (rescueId) {
        socket.leave(`rescue:${rescueId}`);
      }
    });

    socket.on('disconnect', () => {
      // client disconnected
    });
  });

  console.log('[Socket.IO] Real-time WebSocket server initialized');
  return io;
}

function getIO() {
  return io;
}

/**
 * Dispatch real-time event and create persistent database notification
 */
async function emitRescueEvent(eventName, payload, options = {}) {
  if (!io) return;

  const { rescueId, targetUserIds = [], notificationData = null } = options;

  // Broadcast to rescue room if applicable; never leak private location events globally
  if (rescueId) {
    io.to(`rescue:${rescueId}`).emit(eventName, payload);
  }
  const isPrivateLocation = eventName === 'driver:location_updated';
  if (!isPrivateLocation) {
    for (const uId of targetUserIds) {
      if (uId) io.to(`user:${uId}`).emit(eventName, payload);
    }
    if (!rescueId && targetUserIds.length === 0) {
      io.emit(eventName, payload);
    }
  }

  // Create persistent notifications for target users
  if (notificationData && targetUserIds.length > 0) {
    for (const uId of targetUserIds) {
      if (uId) {
        try {
          const notif = await Notification.create({
            userId: uId,
            title: notificationData.title,
            message: notificationData.message,
            type: notificationData.type || 'SYSTEM',
            link: notificationData.link || ''
          });

          io.to(`user:${uId}`).emit('notification:new', notif);
        } catch (err) {
          console.error('[Notification Error]', err.message);
        }
      }
    }
  }
}

module.exports = {
  initSocketServer,
  getIO,
  emitRescueEvent
};
