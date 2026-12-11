import type { Provider } from '@nestjs/common';

import { ListClientsApi } from './list-clients.api';
import { ListClientsService } from './list-clients.service';

export * from './list-clients.api';

export const ListClientsProvider: Provider = {
  provide: ListClientsApi,
  useClass: ListClientsService,
};
