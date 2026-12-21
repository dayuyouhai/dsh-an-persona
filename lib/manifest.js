export const manifest = {
  "name": "dsh-an-persona",
  "version": "0.1.14",
  "tools": [
    {
      "name": "persona_get_state",
      "stage": "P0"
    }
  ],
  "sections": [],
  "slots": [
    {
      "name": "dsh-persona",
      "stage": "P0"
    },
    {
      "name": "dsh-persona-dock",
      "stage": "P3"
    },
    {
      "name": "dsh-persona-atlas",
      "stage": "P6"
    }
  ],
  "routes": [
    {
      "name": "/api/dsh-an-persona/trace",
      "stage": "P0"
    },
    {
      "name": "GET /api/dsh-an-persona/control/manifest",
      "stage": "P7"
    },
    {
      "name": "POST /api/dsh-an-persona/control/invoke",
      "stage": "P7"
    },
    {
      "name": "POST /api/dsh-an-persona/control/patch",
      "stage": "P7"
    },
    {
      "name": "POST /api/dsh-an-persona/control/modules/order",
      "stage": "P7"
    },
    {
      "name": "POST /api/dsh-an-persona/control/prompt/order",
      "stage": "P7"
    },
    {
      "name": "POST /api/dsh-an-persona/control/prompt/toggle",
      "stage": "P7"
    },
    {
      "name": "POST /api/dsh-an-persona/control/prompt/reset",
      "stage": "P7"
    },
    {
      "name": "POST /api/dsh-an-persona/control/diary/repair",
      "stage": "P7"
    },
    {
      "name": "/api/dsh-an-persona/doctor",
      "stage": "P0"
    },
    {
      "name": "/api/dsh-an-persona/config",
      "stage": "P0"
    },
    {
      "name": "/api/dsh-an-persona/update",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/update/notes",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/update/dismiss",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/data-dir",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/data-dir/browse",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/data-dir",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/data-dir/pick",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/persona",
      "stage": "P1"
    },
    {
      "name": "/api/dsh-an-persona/memory",
      "stage": "P2"
    },
    {
      "name": "/api/dsh-an-persona/wake",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/wake",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/diary",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/reject",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/reply",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/life",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/tic",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/life/settings",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/life/dry-run",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/life/shift",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/life/note",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/life/drop",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/weather",
      "stage": "P2"
    },
    {
      "name": "/api/dsh-an-persona/search",
      "stage": "P2"
    },
    {
      "name": "/api/dsh-an-persona/owner",
      "stage": "P2"
    },
    {
      "name": "/api/dsh-an-persona/people",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/owner",
      "stage": "P2"
    },
    {
      "name": "/api/dsh-an-persona/aliases",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/aliases",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/terms",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/person/retire",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/person/revise",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/person/delete",
      "stage": "P2"
    },
    {
      "name": "/api/dsh-an-persona/context",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/context",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/fact-audit",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/fact-audit/run",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/facts",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/fact-audit/calibration",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/fact-audit/calibration/answer",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/fact-audit/calibration/skip",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/fact-audit/calibration/config",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/fact-audit/calibration/backfill",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/fact-audit/cards",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/fact-audit/cards/repair",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/fact-audit/cards/backfill",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/debug",
      "stage": "P1"
    },
    {
      "name": "POST /api/dsh-an-persona/debug",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/debug/clear",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/debug/mind",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/consolidation/retry",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/debug/log",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/feed",
      "stage": "P3"
    },
    {
      "name": "POST /api/dsh-an-persona/typing",
      "stage": "P3"
    },
    {
      "name": "POST /api/dsh-an-persona/adjust",
      "stage": "P3"
    },
    {
      "name": "POST /api/dsh-an-persona/profile",
      "stage": "P2"
    },
    {
      "name": "/api/dsh-an-persona/catalog",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/persona/rollback",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/persona/growth/remove",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/persona/growth/rollback",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/memory/mind/settle",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/memory/mind/promote",
      "stage": "P2"
    },
    {
      "name": "POST /api/dsh-an-persona/memory/mind/keep",
      "stage": "P2"
    },
    {
      "name": "/api/dsh-an-persona/dock/history",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/capabilities",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/vision",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/vision",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/model",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/fact-audit/labels",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/fact-audit/labels",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/memory/day-cues/run",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model/upload/vector",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model/upload/fact",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/model/assets",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model/download",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model/download/cancel",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model/guide",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/model/sources",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model/select",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model/prune-old-indexes",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/model/api-sources",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/model/api-sources",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/backup",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/backup/create",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/backup/restore",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/backup/settings",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/backup/pick-dir",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/files/list",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/files/upload",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/files/open",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/search",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/search",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/search/rebuild",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/search/rounds",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/data",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/db/tables",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/db/rows",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/db/search",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/window/open",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/settings.js",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/views.js",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/db_browser.js",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/atlas.css",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/tokens.css",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/shell.css",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/subplugins",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/subplugins",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/subplugins/install",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/atlas.js",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/zx.png",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/world.js",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/world.css",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/atlas/look",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/atlas/look",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/drift",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/persona/observation/keep",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/persona/observation/reject",
      "stage": "P6"
    },
    {
      "name": "/api/dsh-an-persona/learn",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/learn",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/learn/upload",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/learn/folder",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/learn/folder/pick",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/learn/auto",
      "stage": "P6"
    },
    {
      "name": "POST /api/dsh-an-persona/learn/remove",
      "stage": "P6"
    }
  ],
  "commands": [
    {
      "name": "persona",
      "stage": "P2"
    }
  ],
  "provides": [
    {
      "name": "persona.state",
      "stage": "P0"
    },
    {
      "name": "persona.ingress",
      "stage": "P0"
    },
    {
      "name": "persona.chat",
      "stage": "P0"
    },
    {
      "name": "persona.actions",
      "stage": "P0"
    }
  ],
  "events": [
    {
      "name": "behavior/gating-decided",
      "stage": "P2"
    },
    {
      "name": "controller/ticked",
      "stage": "P0"
    },
    {
      "name": "tracing/recorded",
      "stage": "P0"
    },
    {
      "name": "memory/appended",
      "stage": "P2"
    },
    {
      "name": "ui/doctor-checked",
      "stage": "P1"
    }
  ]
}
