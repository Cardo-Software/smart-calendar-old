import type { Provider } from '@nestjs/common';

import { RegisterClientApi } from './register-client.api';
import { RegisterClientService } from './register-client.service';

export * from './register-client.api';

export const RegisterClientProvider: Provider = {
  provide: RegisterClientApi,
  useClass: RegisterClientService,
};
