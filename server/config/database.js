const logger = require('../utils/logger');

module.exports = {
 connect: () => {
 logger.info('Database connection not implemented yet');
 return Promise.resolve();
 },
};