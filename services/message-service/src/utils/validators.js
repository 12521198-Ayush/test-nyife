'use strict';

const Joi = require('joi');

const templateParamSchema = Joi.object({
  type: Joi.string().valid('header', 'body', 'button').required(),
  parameters: Joi.array().items(
    Joi.object({
      type: Joi.string().valid('text', 'currency', 'date_time', 'image', 'video', 'document').required(),
      text: Joi.string().optional(),
      currency: Joi.object({
        fallback_value: Joi.string().required(),
        code: Joi.string().required(),
        amount_1000: Joi.number().required(),
      }).optional(),
      date_time: Joi.object({
        fallback_value: Joi.string().required(),
      }).optional(),
      image: Joi.object({ link: Joi.string().uri().required() }).optional(),
      video: Joi.object({ link: Joi.string().uri().required() }).optional(),
      document: Joi.object({ link: Joi.string().uri().required(), filename: Joi.string().optional() }).optional(),
    }),
  ).required(),
  sub_type: Joi.string().valid('quick_reply', 'url').optional(),
  index: Joi.number().integer().min(0).optional(),
});

const interactiveButtonSchema = Joi.object({
  type: Joi.string().valid('reply').required(),
  reply: Joi.object({
    id: Joi.string().max(256).required(),
    title: Joi.string().max(20).required(),
  }).required(),
});

const interactiveListSectionSchema = Joi.object({
  title: Joi.string().max(24).optional(),
  rows: Joi.array().items(
    Joi.object({
      id: Joi.string().max(200).required(),
      title: Joi.string().max(24).required(),
      description: Joi.string().max(72).optional(),
    }),
  ).min(1).max(10).required(),
});

const sendMessageSchema = Joi.object({
  whatsappAccountId: Joi.string().uuid().required(),
  contactId: Joi.string().uuid().required(),
  to: Joi.string().pattern(/^\d+$/).required()
    .messages({ 'string.pattern.base': 'Phone number must contain only digits' }),
  conversationId: Joi.string().uuid().allow(null).optional(),
  messageType: Joi.string().valid(
    'text', 'image', 'video', 'audio', 'document',
    'interactive', 'reaction', 'location', 'contacts', 'sticker',
  ).required(),

  // text
  content: Joi.string().when('messageType', { is: 'text', then: Joi.required(), otherwise: Joi.optional() }),

  // media (image, video, audio, document, sticker)
  mediaUrl: Joi.string().uri().optional(),
  caption: Joi.string().optional(),
  mediaFilename: Joi.string().optional(),

  // interactive — buttons
  interactiveData: Joi.object({
    type: Joi.string().valid('button', 'list').required(),
    body: Joi.object({ text: Joi.string().max(1024).required() }).required(),
    header: Joi.object({
      type: Joi.string().valid('text', 'image', 'video', 'document').optional(),
      text: Joi.string().optional(),
    }).optional(),
    footer: Joi.object({ text: Joi.string().max(60).optional() }).optional(),
    action: Joi.object({
      buttons: Joi.array().items(interactiveButtonSchema).max(3).optional(),
      button: Joi.string().max(20).optional(),
      sections: Joi.array().items(interactiveListSectionSchema).max(10).optional(),
    }).required(),
  }).when('messageType', { is: 'interactive', then: Joi.required(), otherwise: Joi.optional() }),

  // reaction
  reactionEmoji: Joi.string().when('messageType', { is: 'reaction', then: Joi.required(), otherwise: Joi.optional() }),
  reactionMessageId: Joi.string().when('messageType', { is: 'reaction', then: Joi.required(), otherwise: Joi.optional() }),

  // location
  latitude: Joi.number().when('messageType', { is: 'location', then: Joi.required(), otherwise: Joi.optional() }),
  longitude: Joi.number().when('messageType', { is: 'location', then: Joi.required(), otherwise: Joi.optional() }),
  locationName: Joi.string().optional(),
  locationAddress: Joi.string().optional(),

  // contacts
  contactsPayload: Joi.array().items(Joi.object()).when('messageType', { is: 'contacts', then: Joi.required(), otherwise: Joi.optional() }),

  // reply context
  replyToMessageId: Joi.string().uuid().allow(null).optional(),
  replyToWaMessageId: Joi.string().allow(null).optional(),

  campaignId: Joi.string().uuid().allow(null).optional(),
});

const sendTemplateMessageSchema = Joi.object({
  whatsappAccountId: Joi.string().uuid().required(),
  contactId: Joi.string().uuid().required(),
  to: Joi.string().pattern(/^\d+$/).required(),
  conversationId: Joi.string().uuid().allow(null).optional(),
  templateName: Joi.string().required(),
  templateLanguage: Joi.string().default('en_US'),
  templateParams: Joi.array().items(templateParamSchema).optional(),
  campaignId: Joi.string().uuid().allow(null).optional(),
  replyToMessageId: Joi.string().uuid().allow(null).optional(),
});

const getConversationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(50),
  whatsappAccountId: Joi.string().uuid().optional(),
});

const markReadSchema = Joi.object({});

module.exports = {
  sendMessageSchema,
  sendTemplateMessageSchema,
  getConversationSchema,
  markReadSchema,
};
