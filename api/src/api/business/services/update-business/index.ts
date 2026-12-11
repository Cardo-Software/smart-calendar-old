import type { Provider } from '@nestjs/common';

import { UpdateBusinessApi } from './update-business.api';
import { UpdateBusinessService } from './update-business.service';

export * from './update-business.api';

export const UpdateBusinessProvider: Provider = {
  provide: UpdateBusinessApi,
  useClass: UpdateBusinessService,
};
