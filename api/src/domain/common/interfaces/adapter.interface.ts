/**
 * Contrato base de los puertos del dominio: un adapter = UNA operación de
 * datos sobre una entidad. Las features inyectan la clase abstracta que lo
 * extiende, nunca la implementación.
 */
export abstract class IAdapter<I, O> {
  abstract execute(params: I): O;
}
