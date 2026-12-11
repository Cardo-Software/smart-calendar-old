import type { Provider } from '@nestjs/common';

import { ChangeAccountPasswordApi } from './change-account-password.api';
import { ChangeAccountPasswordService } from './change-account-password.service';

export * from './change-account-password.api';

export const ChangeAccountPasswordProvider: Provider = {
  provide: ChangeAccountPasswordApi,
  useClass: ChangeAccountPasswordService,
};
