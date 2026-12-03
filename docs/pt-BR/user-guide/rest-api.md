# API REST somente de leitura

Use um token de agente para ler o Homora em scripts ou sensores de automação. Crie o token em **Gerenciar → Agentes**, concedendo apenas as permissões de leitura necessárias. O mesmo token funciona no MCP e na API REST; proteja-o como uma senha. A API não aceita sessões do navegador nem oferece operações de escrita.

```sh
export TOKEN='SEU_TOKEN'
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/v1/status
```

Um sensor REST genérico pode consultar `/api/v1/status` com o cabeçalho `Authorization: Bearer <token>` e ler `counts.down` ou `canMeasure` do JSON. Guarde o token no cofre de segredos da automação. `services:read` permite ler o resumo e os serviços; `probes:read`, as sondas; `incidents:read`, os incidentes. `GET /api/v1/openapi.json` documenta todas as rotas e respostas. Para incidentes, use `open=true`, `limit` (1–100) e o `nextBefore` retornado como `before` na próxima página. Um token revogado ou substituído deixa de funcionar imediatamente. O limite é de 120 requisições por token por minuto e leituras bem-sucedidas são registradas na atividade.

Mantenha o Homora e esta API em redes sob seu controle. A exposição à internet não foi protegida nem validada. O contrato v1 permite adições com aumento da versão minor; mudanças incompatíveis exigem v2.
