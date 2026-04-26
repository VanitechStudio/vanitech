class BaseConnector:
    def __init__(self, **kwargs):
        self.config = kwargs

    def health(self):
        return self.health_check()

    def health_check(self):
        raise NotImplementedError("health_check() must be implemented by connector")

    def provision_tenant(self, data, *, request_id: str | None = None):
        del request_id
        return self.create_tenant(data)

    def create_tenant(self, data):
        raise NotImplementedError("create_tenant() must be implemented by connector")

    def suspend_tenant(self, tenant_id: str, payload: dict | None = None, *, request_id: str | None = None):
        del tenant_id, payload, request_id
        raise NotImplementedError("suspend_tenant() must be implemented by connector")

    def reactivate_tenant(self, tenant_id: str, *, request_id: str | None = None):
        del tenant_id, request_id
        raise NotImplementedError("reactivate_tenant() must be implemented by connector")

    def update_plan(self, tenant_id: str, payload: dict, *, request_id: str | None = None):
        del tenant_id, payload, request_id
        raise NotImplementedError("update_plan() must be implemented by connector")

    def get_usage(self, tenant_id: str, *, request_id: str | None = None):
        del tenant_id, request_id
        raise NotImplementedError("get_usage() must be implemented by connector")

    def deprovision_tenant(self, tenant_id: str, *, request_id: str | None = None):
        del tenant_id, request_id
        raise NotImplementedError("deprovision_tenant() must be implemented by connector")

    def create_user(self, data):
        raise NotImplementedError("create_user() must be implemented by connector")
