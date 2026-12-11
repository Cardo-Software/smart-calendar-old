import type { Provider } from '@nestjs/common';

import { UpdateMyProfileApi } from './update-my-profile.api';
import { UpdateMyProfileService } from './update-my-profile.service';

export * from './update-my-profile.api';

export const UpdateMyProfileProvider: Provider = {
  provide: UpdateMyProfileApi,
  useClass: UpdateMyProfileService,
};
