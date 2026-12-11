import type { Provider } from '@nestjs/common';

import { GetMyProfileApi } from './get-my-profile.api';
import { GetMyProfileService } from './get-my-profile.service';

export * from './get-my-profile.api';

export const GetMyProfileProvider: Provider = {
  provide: GetMyProfileApi,
  useClass: GetMyProfileService,
};
