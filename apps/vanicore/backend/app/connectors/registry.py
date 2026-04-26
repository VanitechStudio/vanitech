from app.connectors.base import BaseConnector


_CONNECTOR_REGISTRY: dict[str, type[BaseConnector]] = {}


def _normalize_registry_key(value: str, field_name: str) -> str:
    normalized = (value or "").strip().lower()
    if not normalized:
        raise ValueError(f"{field_name} is required")
    return normalized


def register_connector(
    product_code: str | None,
    connector_class: type[BaseConnector],
    *,
    connector_type: str | None = None,
) -> None:
    if not issubclass(connector_class, BaseConnector):
        raise ValueError("connector_class must inherit from BaseConnector")

    keys: set[str] = set()
    if product_code is not None:
        keys.add(_normalize_registry_key(product_code, "product_code"))
    if connector_type is not None:
        keys.add(_normalize_registry_key(connector_type, "connector_type"))
    if not keys:
        raise ValueError("product_code or connector_type is required")

    for key in keys:
        _CONNECTOR_REGISTRY[key] = connector_class


def get_connector(
    product_code: str | None = None,
    *,
    connector_type: str | None = None,
    **kwargs,
) -> BaseConnector:
    lookup_keys: list[tuple[str, str]] = []
    if connector_type is not None:
        lookup_keys.append(("connector_type", _normalize_registry_key(connector_type, "connector_type")))
    if product_code is not None:
        lookup_keys.append(("product_code", _normalize_registry_key(product_code, "product_code")))
    if not lookup_keys:
        raise ValueError("product_code or connector_type is required")

    connector_class = None
    selected_key_label = lookup_keys[0][0]
    selected_key_value = lookup_keys[0][1]
    for key_label, key_value in lookup_keys:
        connector_class = _CONNECTOR_REGISTRY.get(key_value)
        selected_key_label = key_label
        selected_key_value = key_value
        if connector_class is not None:
            break

    if connector_class is None:
        known_connectors = ", ".join(sorted(_CONNECTOR_REGISTRY.keys())) or "none"
        raise ValueError(
            f"Connector not found for {selected_key_label} '{selected_key_value}'. "
            f"Registered connectors: {known_connectors}."
        )

    return connector_class(**kwargs)
