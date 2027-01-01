const subscribersByProject = new Map();

export const subscribeToProject = (projectId, userId, response) => {
  const subscribers = subscribersByProject.get(projectId) || new Set();
  const subscriber = { userId: userId.toString(), response };
  subscribers.add(subscriber);
  subscribersByProject.set(projectId, subscribers);

  return () => {
    subscribers.delete(subscriber);
    if (subscribers.size === 0) subscribersByProject.delete(projectId);
  };
};

export const closeProjectSubscriber = (projectId, userId) => {
  const projectKey = projectId.toString();
  const subscribers = subscribersByProject.get(projectKey);
  if (!subscribers) return;

  for (const subscriber of subscribers) {
    if (subscriber.userId === userId.toString()) {
      subscribers.delete(subscriber);
      if (!subscriber.response.destroyed && !subscriber.response.writableEnded) {
        subscriber.response.write(
          'event: project.changed\ndata: {"event":"membership.revoked"}\n\n'
        );
      }
      subscriber.response.end();
    }
  }
  if (subscribers.size === 0) subscribersByProject.delete(projectKey);
};

export const closeProjectSubscribers = (projectId) => {
  const projectKey = projectId.toString();
  const subscribers = subscribersByProject.get(projectKey);
  if (!subscribers) return;

  for (const subscriber of subscribers) {
    subscriber.response.end();
  }
  subscribersByProject.delete(projectKey);
};

export const publishProjectEvent = (projectId, event = 'changed') => {
  const subscribers = subscribersByProject.get(projectId.toString());
  if (!subscribers) return;

  const message = `event: project.changed\ndata: ${JSON.stringify({ event })}\n\n`;
  for (const subscriber of subscribers) {
    const { response } = subscriber;
    if (response.destroyed || response.writableEnded) {
      subscribers.delete(subscriber);
      continue;
    }
    response.write(message);
  }
  if (subscribers.size === 0) subscribersByProject.delete(projectId.toString());
};
