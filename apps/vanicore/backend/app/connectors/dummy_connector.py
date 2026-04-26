from app.connectors.base import BaseConnector


class DummyConnector(BaseConnector):
    def health(self):
        return {"status": "ok", "connector": "dummy"}

    def health_check(self):
        return self.health()

    def provision_tenant(self, data, *, request_id: str | None = None):
        return {
            "status": "created",
            "connector": "dummy",
            "request_id": request_id,
            "data": data,
        }

    def create_tenant(self, data):
        return self.provision_tenant(data)

    def suspend_tenant(self, tenant_id: str, payload: dict | None = None, *, request_id: str | None = None):
        return {
            "status": "ok",
            "connector": "dummy",
            "tenant_id": tenant_id,
            "request_id": request_id,
            "payload": payload or {},
            "action": "suspend",
        }

    def reactivate_tenant(self, tenant_id: str, *, request_id: str | None = None):
        return {
            "status": "ok",
            "connector": "dummy",
            "tenant_id": tenant_id,
            "request_id": request_id,
            "action": "reactivate",
        }

    def update_plan(self, tenant_id: str, payload: dict, *, request_id: str | None = None):
        return {
            "status": "ok",
            "connector": "dummy",
            "tenant_id": tenant_id,
            "request_id": request_id,
            "payload": payload,
            "action": "update_plan",
        }

    def get_usage(self, tenant_id: str, *, request_id: str | None = None):
        return {
            "status": "ok",
            "connector": "dummy",
            "tenant_id": tenant_id,
            "request_id": request_id,
            "storage_used_bytes": 0,
            "users_count": 0,
            "rooms_count": 0,
            "files_count": 0,
        }

    def deprovision_tenant(self, tenant_id: str, *, request_id: str | None = None):
        return {
            "status": "ok",
            "connector": "dummy",
            "tenant_id": tenant_id,
            "request_id": request_id,
            "action": "deprovision",
        }

    def create_user(self, data):
        return {"status": "created", "data": data}
