/********************************************************************************
 * Copyright (C) 2026 Agent IDE - Eclipse Theia IDE extension.
 *
 * SPDX-License-Identifier: MIT
 ********************************************************************************/

import { PreferenceSchema } from '@theia/core/lib/common/preferences/preference-schema';

export const AGENT_IDE_PREFERENCE_SCHEMA: PreferenceSchema = {
  properties: {
    'agentIde.verificationTaskLabel': {
      type: 'string',
      default: '',
      description: 'Task label to run after applying changes (e.g. "build", "test"). Empty = disabled.',
    },
    'agentIde.turnTimeoutMs': {
      type: 'number',
      default: 0,
      minimum: 0,
      description: 'Turn timeout in milliseconds. 0 = no timeout. When exceeded, the current request is cancelled.',
    },
  },
};
