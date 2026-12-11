import type { Provider } from '@nestjs/common';

import { LoginClientApi } from './login-client.api';
import { LoginClientService } from './login-client.service';

export * from './login-client.api';

export const LoginClientProvider: Provider = {
  provide: LoginClientApi,
  useClass: LoginClientService,
};
