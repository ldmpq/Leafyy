import { useState } from 'react';

export const useSettings = () => {
  const [notifications, setNotifications] = useState([
    { id: 1, title: 'Streak Milestone!', desc: 'You reached a 12-day study streak. Keep it up!', time: '10m ago', unread: true, icon: '🔥' },
  ]);

  const markAllAsRead = () => {
    setNotifications(notifications.map(n => ({ ...n, unread: false })));
  };

  return {
    notifications, markAllAsRead
  };
};
