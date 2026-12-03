# ADR 0046: Guest identity belongs to shared contracts

**Status:** Accepted

## Context

Host links and integration inventories use the same guest identity and validation. Having shared
contracts import the integration SDK reverses the intended package dependency.

## Decision

`@homora/shared` owns the guest type and node-name and VMID validators. Integrations depend on
shared contracts and continue to re-export these names for existing consumers.

## Alternatives

A separate identity package would add a workspace package for a small contract. Duplicating the
validators could cause host links and integration inventories to disagree.

## Consequences

The shared package no longer depends on integrations. Existing integration imports remain valid;
changes to identity validation affect both consumers and require compatibility review.
