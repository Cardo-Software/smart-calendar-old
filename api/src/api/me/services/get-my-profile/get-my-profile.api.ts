import type { RequestActor } from '../../../authentication';
import type { MyProfileView } from '../../dto';

export abstract class GetMyProfileApi {
  abstract execute(actor: RequestActor): Promise<MyProfileView>;
}
