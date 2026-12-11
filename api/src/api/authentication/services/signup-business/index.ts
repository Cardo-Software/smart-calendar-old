import type { Provider } from '@nestjs/common';

import { SignupBusinessApi } from './signup-business.api';
import { SignupBusinessService } from './signup-business.service';

export * from './signup-business.api';

export const SignupBusinessProvider: Provider = {
  provide: SignupBusinessApi,
  useClass: SignupBusinessService,
};
