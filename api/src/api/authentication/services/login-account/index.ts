import type { Provider } from '@nestjs/common';

import { LoginAccountApi } from './login-account.api';
import { LoginAccountService } from './login-account.service';

export * from './login-account.api';

export const LoginAccountProvider: Provider = {
  provide: LoginAccountApi,
  useClass: LoginAccountService,
};
