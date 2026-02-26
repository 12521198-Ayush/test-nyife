const responseUtils = require('./utils/response');
const kafkaTopics = require('./kafka/topics');

module.exports = {
  ...require('./errors'),
  ...responseUtils,
  response: responseUtils,
  ...require('./utils/logger'),
  ...require('./utils/constants'),
  ...require('./utils/encryption'),
  kafka: kafkaTopics,
  KafkaTopics: kafkaTopics,
};
