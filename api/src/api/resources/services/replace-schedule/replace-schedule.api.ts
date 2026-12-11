import type { RequestActor } from '../../../authentication';
import type { ReplaceScheduleDto, ScheduleEntryView } from '../../dto';

export type ReplaceScheduleCommand = ReplaceScheduleDto;

/** Sustituye el horario semanal completo del recurso. */
export abstract class ReplaceScheduleApi {
  abstract execute(
    actor: RequestActor,
    resourceId: string,
    command: ReplaceScheduleCommand,
  ): Promise<ScheduleEntryView[]>;
}
