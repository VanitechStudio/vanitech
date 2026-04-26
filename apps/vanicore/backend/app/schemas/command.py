from typing import Literal

from pydantic import BaseModel


class CommandResponse(BaseModel):
    status: str
    message: str


class CommandStatusResponse(BaseModel):
    service: str
    runtime: Literal["docker-swarm", "docker-container", "unmanaged"]
    status: str
    message: str | None = None
    swarm_service: str | None = None
    container_name: str | None = None
