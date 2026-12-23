const roleHomePaths = {
  user: '/orders',
  agent: '/agent/deliveries',
  admin: '/admin',
};

export function getHomePath(role) {
  return roleHomePaths[role] || '/login';
}
