import { Global, Module } from '@nestjs/common';

import { BusinessChangesService } from './business-changes.service';

@Global()
@Module({
  providers: [BusinessChangesService],
  exports: [BusinessChangesService],
})
export class BusinessChangesModule {}
