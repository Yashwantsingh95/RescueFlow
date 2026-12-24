const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const axios = require('axios');
const User = require('../models/User');
const Shelter = require('../models/Shelter');
const Driver = require('../models/Driver');
const { getJwtSecret } = require('../middleware/authMiddleware');
const { geocodeAddress } = require('../services/mapService');

const ALLOWED_ROLES = ['DONOR', 'SHELTER', 'DRIVER'];
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const generateToken = (userId, role) => {
  return jwt.sign(
    { userId, role },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
};

// @desc    Register a new user
// @route   POST /api/auth/register
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role, location } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, password, and role'
      });
    }

    const normalizedRole = String(role).toUpperCase();
    if (!ALLOWED_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid account role'
      });
    }
    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long'
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Email is already registered'
      });
    }

    const userLocation = (location && Array.isArray(location.coordinates) && location.coordinates.length === 2 && !isNaN(location.coordinates[0]) && !isNaN(location.coordinates[1]))
      ? {
          type: 'Point',
          coordinates: [Number(location.coordinates[0]), Number(location.coordinates[1])],
          address: location.address || ''
        }
      : undefined;

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      authProvider: 'LOCAL',
      role: normalizedRole,
      ...(userLocation ? { location: userLocation } : {})
    });

    // Auto-scaffold Shelter or Driver profile if applicable
    if (user.role === 'SHELTER') {
      await Shelter.create({
        userId: user._id,
        name: user.name,
        ...(userLocation ? { location: userLocation } : {}),
        capacity: 100,
        currentOccupancy: 0,
        foodPreferences: ['Vegetarian', 'Cooked Meals', 'All'],
        currentNeed: 'HIGH'
      });
    } else if (user.role === 'DRIVER') {
      await Driver.create({
        userId: user._id,
        name: user.name,
        phone: '',
        vehicle: 'Volunteer Vehicle',
        ...(userLocation ? { location: userLocation } : {}),
        availability: 'AVAILABLE'
      });
    }

    const token = generateToken(user._id, user.role);

    res.status(201).json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        phone: user.phone || '',
        location: user.location,
        profileCompleted: user.profileCompleted !== false
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login user with email/password
// @route   POST /api/auth/login
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this email. Please create a new account.'
      });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Incorrect password. Please verify and try again.'
      });
    }

    const token = generateToken(user._id, user.role);

    res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        location: user.location
      }
    });
  } catch (error) {
    next(error);
  }
};

const FIREBASE_CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
let firebaseCertsCache = { certs: null, expiresAt: 0 };

const verifyFirebaseIdToken = async (idToken, projectId) => {
  const decodedHeader = jwt.decode(idToken, { complete: true });
  const kid = decodedHeader?.header?.kid;
  if (!kid || decodedHeader?.header?.alg !== 'RS256') {
    throw new Error('Invalid Firebase token header');
  }

  if (!firebaseCertsCache.certs || Date.now() >= firebaseCertsCache.expiresAt) {
    const certRes = await axios.get(FIREBASE_CERTS_URL, { timeout: 5000 });
    const maxAgeMatch = /max-age=(\d+)/i.exec(certRes.headers['cache-control'] || '');
    const ttlMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
    firebaseCertsCache = { certs: certRes.data, expiresAt: Date.now() + ttlMs };
  }

  const cert = firebaseCertsCache.certs[kid];
  if (!cert) {
    throw new Error('Unknown Firebase signing key');
  }

  const payload = jwt.verify(idToken, cert, {
    algorithms: ['RS256'],
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId
  });

  if (!payload.sub || typeof payload.sub !== 'string' || payload.iat > Math.floor(Date.now() / 1000) + 60) {
    throw new Error('Invalid Firebase token claims');
  }
  if (!payload.email || payload.email_verified === false) {
    throw new Error('Firebase Google account email is not verified');
  }

  return {
    googleId: payload.sub,
    email: payload.email,
    name: payload.name || payload.email.split('@')[0],
    picture: payload.picture || ''
  };
};

// @desc    Google Sign-In / Firebase & OAuth verification
// @route   POST /api/auth/google
exports.googleAuth = async (req, res, next) => {
  try {
    const { token: idToken, firebaseIdToken, accessToken, role = 'DONOR', location } = req.body;
    const normalizedRole = String(role).toUpperCase();
    if (!ALLOWED_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid account role'
      });
    }

    if (!firebaseIdToken && !idToken && !accessToken) {
      return res.status(400).json({
        success: false,
        message: 'Google credentials token is required'
      });
    }

    let googleData = null;

    // 0. Firebase Google Sign-In ID token verification (requires FIREBASE_PROJECT_ID)
    if (firebaseIdToken) {
      const projectId = process.env.FIREBASE_PROJECT_ID;
      if (!projectId) {
        return res.status(500).json({
          success: false,
          message: 'FIREBASE_PROJECT_ID is not configured on the backend.'
        });
      }
      try {
        googleData = await verifyFirebaseIdToken(firebaseIdToken, projectId);
      } catch (fbErr) {
        console.warn('[Firebase Auth] ID Token verify failed:', fbErr.message);
        return res.status(401).json({
          success: false,
          message: 'Invalid or expired Firebase Google token'
        });
      }
    }

    // 1. Try Google OAuth ID token verification
    if (idToken) {
      try {
        if (process.env.GOOGLE_CLIENT_ID) {
          const ticket = await googleClient.verifyIdToken({
            idToken,
            audience: process.env.GOOGLE_CLIENT_ID
          });
          const payload = ticket.getPayload();
          googleData = {
            googleId: payload.sub,
            email: payload.email,
            name: payload.name,
            picture: payload.picture
          };
        } else {
          // If no GOOGLE_CLIENT_ID in dev env yet, query tokeninfo endpoint directly
          const tokenInfoRes = await axios.get(`https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`);
          googleData = {
            googleId: tokenInfoRes.data.sub,
            email: tokenInfoRes.data.email,
            name: tokenInfoRes.data.name || tokenInfoRes.data.email.split('@')[0],
            picture: tokenInfoRes.data.picture || ''
          };
        }
      } catch (tokenErr) {
        console.warn('[Google Auth] ID Token verify warning:', tokenErr.message);
      }
    }

    // 2. Try Google Access Token if ID token wasn't provided or failed
    if (!googleData && accessToken) {
      try {
        const userInfoRes = await axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` }
        });
        googleData = {
          googleId: userInfoRes.data.sub,
          email: userInfoRes.data.email,
          name: userInfoRes.data.name,
          picture: userInfoRes.data.picture
        };
      } catch (accessErr) {
        console.warn('[Google Auth] Access Token verify warning:', accessErr.message);
      }
    }

    if (!googleData || !googleData.email) {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired Google authentication credentials'
      });
    }

    // Find or create user
    let user = await User.findOne({
      $or: [
        { googleId: googleData.googleId },
        { email: googleData.email.toLowerCase() }
      ]
    });

    let isNewUser = false;
    if (user) {
      // Update Google metadata if not set
      if (!user.googleId) user.googleId = googleData.googleId;
      if (!user.avatar) user.avatar = googleData.picture;
      await user.save();
    } else {
      isNewUser = true;
      const validLocation =
        location && Array.isArray(location.coordinates) && location.coordinates.length === 2
          ? {
              type: 'Point',
              coordinates: [Number(location.coordinates[0]), Number(location.coordinates[1])],
              address: location.address || ''
            }
          : undefined;

      // First-time Google registration: collect basic details on onboarding screen
      user = await User.create({
        name: googleData.name,
        email: googleData.email.toLowerCase(),
        authProvider: 'GOOGLE',
        googleId: googleData.googleId,
        avatar: googleData.picture,
        phone: '',
        profileCompleted: false,
        role: normalizedRole,
        ...(validLocation ? { location: validLocation } : {})
      });
    }

    const token = generateToken(user._id, user.role);

    res.json({
      success: true,
      token,
      isNewUser,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        phone: user.phone || '',
        location: user.location,
        profileCompleted: user.profileCompleted !== false
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Complete onboarding profile for new Google sign-ups
// @route   PATCH /api/auth/onboarding
// @access  Private
exports.completeOnboarding = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { name, role, phone, vehicle, address, latitude, longitude } = req.body;
    const isInitialOnboarding = user.profileCompleted === false;

    const targetRole = isInitialOnboarding && role
      ? String(role).toUpperCase()
      : user.role;

    if (!ALLOWED_ROLES.includes(targetRole)) {
      return res.status(400).json({ success: false, message: 'Invalid account role' });
    }

    const cleanName = typeof name === 'string' && name.trim() ? name.trim() : user.name;
    const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
    const cleanAddress = typeof address === 'string' ? address.trim() : '';
    const cleanVehicle = typeof vehicle === 'string' ? vehicle.trim() : '';

    if (targetRole === 'DRIVER' && !cleanPhone) {
      return res.status(400).json({ success: false, message: 'Phone number is required for drivers' });
    }
    if ((targetRole === 'DONOR' || targetRole === 'SHELTER') && !cleanAddress) {
      return res.status(400).json({ success: false, message: 'Address is required' });
    }

    // Build location from explicit GPS coords, geocoded address, or existing user location
    let locationData = user.location;
    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    const hasCoords = latitude !== undefined && longitude !== undefined &&
      !isNaN(latNum) && !isNaN(lngNum) &&
      latNum >= -90 && latNum <= 90 && lngNum >= -180 && lngNum <= 180;

    if (hasCoords) {
      locationData = {
        type: 'Point',
        coordinates: [lngNum, latNum],
        address: cleanAddress || user.location?.address || ''
      };
    } else if (cleanAddress) {
      try {
        const geo = await geocodeAddress(cleanAddress);
        locationData = {
          type: 'Point',
          coordinates: geo.coordinates,
          address: cleanAddress
        };
      } catch {
        locationData = {
          type: 'Point',
          coordinates: [77.2197, 28.6328],
          address: cleanAddress
        };
      }
    }

    user.name = cleanName;
    user.phone = cleanPhone;
    user.role = targetRole;
    if (locationData?.coordinates?.length === 2) {
      user.location = locationData;
    }
    user.profileCompleted = true;
    await user.save();

    if (targetRole === 'SHELTER') {
      const existingShelter = await Shelter.findOne({ userId: user._id });
      if (existingShelter) {
        existingShelter.name = cleanName;
        if (locationData?.coordinates?.length === 2) existingShelter.location = locationData;
        await existingShelter.save();
      } else {
        await Shelter.create({
          userId: user._id,
          name: cleanName,
          ...(locationData?.coordinates?.length === 2 ? { location: locationData } : {}),
          capacity: 100,
          currentOccupancy: 0,
          foodPreferences: ['Vegetarian', 'Cooked Meals', 'All'],
          currentNeed: 'HIGH'
        });
      }
    } else if (targetRole === 'DRIVER') {
      const existingDriver = await Driver.findOne({ userId: user._id });
      if (existingDriver) {
        existingDriver.name = cleanName;
        existingDriver.phone = cleanPhone;
        if (cleanVehicle) existingDriver.vehicle = cleanVehicle;
        if (locationData?.coordinates?.length === 2) existingDriver.location = { ...existingDriver.location, ...locationData };
        await existingDriver.save();
      } else {
        await Driver.create({
          userId: user._id,
          name: cleanName,
          phone: cleanPhone,
          vehicle: cleanVehicle || 'Volunteer Vehicle',
          ...(locationData?.coordinates?.length === 2 ? { location: locationData } : {}),
          availability: 'AVAILABLE'
        });
      }
    }

    const token = generateToken(user._id, user.role);

    res.json({
      success: true,
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        phone: user.phone,
        location: user.location,
        profileCompleted: true
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    let extra = {};

    if (user.role === 'SHELTER') {
      extra.shelter = await Shelter.findOne({ userId: user._id });
    } else if (user.role === 'DRIVER') {
      extra.driver = await Driver.findOne({ userId: user._id });
    }

    res.json({
      success: true,
      user,
      ...extra
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get public authentication configuration
// @route   GET /api/auth/config
exports.getAuthConfig = (req, res) => {
  res.json({
    success: true,
    googleClientId: process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || ''
  });
};

// @desc    Seed database on demand (development only when SEED_DEMO=true)
// @route   GET /api/auth/seed
exports.triggerSeed = async (req, res, next) => {
  if (process.env.NODE_ENV === 'production' || process.env.SEED_DEMO !== 'true') {
    return res.status(403).json({
      success: false,
      message: 'Seeding is disabled in this environment'
    });
  }
  try {
    const { seedData } = require('../utils/seeder');
    await seedData();
    res.json({
      success: true,
      message: 'Seed completed successfully'
    });
  } catch (error) {
    next(error);
  }
};

