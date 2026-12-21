// Removes the push notification entitlement that expo-notifications adds.
// The app only uses local notifications, which need no entitlement, and a free Apple ID
// (personal team) cannot sign an app that asks for push.
const { withEntitlementsPlist } = require('expo/config-plugins');

module.exports = function withoutPush(config) {
  return withEntitlementsPlist(config, (c) => {
    delete c.modResults['aps-environment'];
    return c;
  });
};
