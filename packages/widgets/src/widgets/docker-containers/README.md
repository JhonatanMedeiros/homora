# Docker containers

Portable page widget over the host-owned `homora:docker-containers` v1 source, read with
`readSource`. It shows containers that need attention and lists stopped and paused ones apart. Only
current readings are counted, and a running container without a healthcheck is never called healthy.
See [ADR 0036](../../../../../docs/decisions/0036-docker-container-state.md).
