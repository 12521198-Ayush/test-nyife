'use strict';

const { Router } = require('express');
const passport = require('passport');
const oauthController = require('../controllers/oauth.controller');

const router = Router();

// ─── Google OAuth ──────────────────────────────────────────────────────────
router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'], session: false }),
);

router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/api/v1/auth/oauth/google/failure' }),
  oauthController.googleCallback,
);

// ─── Facebook OAuth ────────────────────────────────────────────────────────
router.get(
  '/facebook',
  passport.authenticate('facebook', { scope: ['email'], session: false }),
);

router.get(
  '/facebook/callback',
  passport.authenticate('facebook', { session: false, failureRedirect: '/api/v1/auth/oauth/facebook/failure' }),
  oauthController.facebookCallback,
);

module.exports = router;
