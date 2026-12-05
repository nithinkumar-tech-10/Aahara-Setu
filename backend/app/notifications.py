class NotificationSender:
    def send_offer(self, receiver_ids: list[str], donation_id: str) -> None:
        raise NotImplementedError


class NoopNotificationSender(NotificationSender):
    """Notification delivery is intentionally disabled for this pilot."""
    def send_offer(self, receiver_ids: list[str], donation_id: str) -> None:
        return None


notifications = NoopNotificationSender()
