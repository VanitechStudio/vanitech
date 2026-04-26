from app.connectors.base import BaseConnector
from app.connectors.dummy_connector import DummyConnector
from app.connectors.http_client import HTTPClient, HTTPClientError
from app.connectors.pecs_connector import PecsConnector
from app.connectors.registry import get_connector, register_connector


register_connector("dummy", DummyConnector)
register_connector("pecs", PecsConnector, connector_type="pecs")
register_connector("PECS", PecsConnector, connector_type="pecs")


__all__ = [
    "BaseConnector",
    "DummyConnector",
    "HTTPClient",
    "HTTPClientError",
    "PecsConnector",
    "get_connector",
    "register_connector",
]
