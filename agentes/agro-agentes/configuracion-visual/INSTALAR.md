# Activar el agente visual

La sesión actual no autoriza escrituras dentro de `.codex` ni `.agents`. Para activar el agente personalizado en Codex, copiá manualmente desde el Explorador:

- `agro-visual.toml` → `.codex/agents/agro-visual.toml`
- La carpeta `agro-imagenes` (con `SKILL.md`) → `.agents/skills/agro-imagenes/`

Reabrí el proyecto en Codex. Si el agente personalizado no está disponible, el coordinador puede ofrecer ejecutar esta skill secuencialmente o usar un subagente equivalente con estas instrucciones explícitas.

Cuando el agente encuentre una imagen pero falle la descarga desde la terminal, puede intentar la descarga nativa del navegador autorizado. Si Codex solicita permiso para descargar, concedelo únicamente si reconocés el sitio y querés guardar esa imagen. Si el permiso se deniega, esa descarga queda pendiente y no se intenta eludir el bloqueo. Las fotos candidatas sin permiso editorial comprobado requieren revisión antes de publicar.
