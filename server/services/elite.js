// A paid flag can outlive a missed renewal or cancellation notification.
module.exports = function hasElite(user) {
  return user?.subscriptionStatus === 'premium' && new Date(user.subscriptionEndsAt).getTime() > Date.now()
}
