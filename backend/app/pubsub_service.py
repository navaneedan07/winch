"""Google Cloud Pub/Sub event publisher with clean local no-op fallback."""

import json
from typing import Any, Dict, Optional

from app.config import settings

try:
    from google.cloud import pubsub_v1
except Exception:
    pubsub_v1 = None


class AsyncEventPublisher:
    """Publishes asynchronous alert/case domain events to Google Cloud Pub/Sub."""

    def __init__(self) -> None:
        """Initialize the Pub/Sub publisher client when enabled and configured."""
        self.publisher: Optional[Any] = None
        self.topic_path: Optional[str] = None
        if settings.pubsub_enabled and settings.gcp_project_id and pubsub_v1 is not None:
            try:
                self.publisher = pubsub_v1.PublisherClient()
                self.topic_path = self.publisher.topic_path(
                    settings.gcp_project_id, settings.pubsub_topic_id
                )
            except Exception:
                self.publisher = None

    def publish_event(self, event_type: str, payload: Dict[str, Any]) -> bool:
        """Publish an asynchronous JSON event to the configured Pub/Sub topic.

        Args:
            event_type: Normalized uppercase event identifier.
            payload: Event data payload to serialize as UTF-8 JSON.

        Returns:
            ``True`` if submitted to Pub/Sub, ``False`` if running in local fallback.
        """
        if not self.publisher or not self.topic_path:
            return False
        try:
            body = json.dumps({"event_type": event_type, "payload": payload}, default=str).encode(
                "utf-8"
            )
            self.publisher.publish(self.topic_path, body)
            return True
        except Exception:
            return False
