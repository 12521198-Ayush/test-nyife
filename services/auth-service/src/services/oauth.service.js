'use strict';

const {
  createLogger,
  encrypt,
} = require('../../../../shared');

const logger = createLogger('auth-service:oauth-service');

class OAuthService {
  constructor(models) {
    this.User = models.User;
    this.OAuthAccount = models.OAuthAccount;
  }

  /**
   * Find or create a user from an OAuth profile.
   * - If an OAuthAccount already exists for provider+providerId → login that user.
   * - Else if a User exists with the same email → link the OAuth account.
   * - Else → create a new User + OAuthAccount.
   *
   * @param {Object} params
   * @param {string} params.provider       – 'google' | 'facebook'
   * @param {string} params.providerId     – unique id from the provider
   * @param {string} params.email          – email from the provider profile
   * @param {string} params.firstName
   * @param {string} params.lastName
   * @param {string} [params.accessToken]  – provider access token (will be encrypted)
   * @param {string} [params.refreshToken] – provider refresh token (will be encrypted)
   * @returns {Object} user (safe JSON)
   */
  async findOrCreateOAuthUser({ provider, providerId, email, firstName, lastName, accessToken, refreshToken }) {
    // 1. Check if OAuth account already exists
    const existingOAuth = await this.OAuthAccount.findOne({
      where: { provider, providerId },
      include: [{ model: this.User, as: 'user' }],
    });

    if (existingOAuth && existingOAuth.user) {
      // Update tokens if changed
      await existingOAuth.update({
        accessToken: accessToken ? encrypt(accessToken) : existingOAuth.accessToken,
        refreshToken: refreshToken ? encrypt(refreshToken) : existingOAuth.refreshToken,
        providerEmail: email,
      });

      logger.info('OAuth login – existing account', { provider, userId: existingOAuth.user.id });
      return existingOAuth.user.toSafeJSON();
    }

    // 2. Check if a user exists with the same email → link
    let user = await this.User.findOne({ where: { email } });

    if (user) {
      await this.OAuthAccount.create({
        userId: user.id,
        provider,
        providerId,
        providerEmail: email,
        accessToken: accessToken ? encrypt(accessToken) : null,
        refreshToken: refreshToken ? encrypt(refreshToken) : null,
      });

      // Mark email as verified since the OAuth provider verified it
      if (!user.isEmailVerified) {
        await user.update({ isEmailVerified: true, status: 'active' });
      }

      logger.info('OAuth account linked to existing user', { provider, userId: user.id });
      return user.toSafeJSON();
    }

    // 3. Create new user + OAuth account
    user = await this.User.create({
      email,
      firstName,
      lastName: lastName || null,
      status: 'active',
      isEmailVerified: true,
    });

    await this.OAuthAccount.create({
      userId: user.id,
      provider,
      providerId,
      providerEmail: email,
      accessToken: accessToken ? encrypt(accessToken) : null,
      refreshToken: refreshToken ? encrypt(refreshToken) : null,
    });

    logger.info('New OAuth user created', { provider, userId: user.id });
    return user.toSafeJSON();
  }
}

module.exports = OAuthService;
