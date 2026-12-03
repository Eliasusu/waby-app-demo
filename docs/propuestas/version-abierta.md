# Propuesta — Versión abierta: registro con revisión y rutinas propias

- Estado: propuesta (3/12/2026). Todavía **no es un ADR**: falta resolver las preguntas abiertas. Cuando se decidan, lo que quede firme pasa a `docs/adr/` y al SPEC.
- Reemplaza, cuando se haga, a "Testers y rutinas propias por usuario (MVP siguiente)" de [SPEC.md](../../SPEC.md#fuera-de-alcance-por-ahora).

## Cómo está hoy

- Entra solo quien tiene su email en `config/acceso.emails`. El resto ve "Pedile acceso a Elias". La lista se edita a mano en la consola.
- Los datos de cada uno ya viven bajo `users/{uid}`, separados por usuario.
- Hay una sola rutina: `src/domain/programs/calistenia-elias.json`, en el código. Cambiarla es editar el JSON y redeployar. No hay editor.
- Los ejercicios están definidos dentro de esa rutina, y los ejercicios testeados (`Assessment`) son fijos.

## Lo decidido

1. **Cualquiera puede entrar.** El login con Google queda abierto: cualquier cuenta puede iniciar sesión.
2. **Hasta que lo des de alta, queda "pendiente de revisión".** Una cuenta nueva no puede usar la app. El alta la das vos desde la consola de Firebase.
3. **Cada usuario arma lo suyo:** sus rutinas, bloques, metas, etc.
4. **Para eso, primero hace falta un catálogo de ejercicios comunes,** compartido entre todos.
5. **Después, la opción de crear ejercicios propios,** como en Waby.

## Preguntas abiertas

**Alta y revisión**
- ¿Qué ve exactamente alguien pendiente? ¿Solo un mensaje, o puede mirar algo de la app?
- ¿Cómo se marca el alta en Firebase? ¿Se sigue con la lista `config/acceso.emails`, o cada usuario tiene un estado en su documento (`users/{uid}`)? Con el login abierto, las reglas tienen que dejar que una cuenta pendiente cree su perfil sin poder hacer nada más.
- ¿Cómo te enterás de que hay alguien esperando? ¿Mirás la consola cada tanto, o querés un aviso?
- ¿Se puede dar de baja o rechazar a alguien?

**Rutinas propias**
- ¿Dónde viven las rutinas de cada uno? Hoy la rutina es un JSON en el código. Las propias tienen que estar en Firestore, y ese cambio afecta al modelo del ADR-0001.
- ¿Tu rutina actual pasa a ser una más en Firestore? ¿Sirve como plantilla para los demás?
- ¿Cómo se arma una rutina desde la app? Hoy no hay editor, y es la pieza más grande.
- ¿Los ejercicios testeados y las metas siguen fijos, o los elige cada uno?

**Catálogo común y ejercicios propios**
- ¿Dónde vive el catálogo? ¿Un JSON en el código, como la rutina hoy, o en Firestore? ¿Lo mantenés solo vos?
- ¿Qué campos tiene un ejercicio? Hoy `Exercise` tiene `metricType`, `load` y `perSide`.
- Los ejercicios propios, ¿son privados de cada usuario? ¿Pueden pasar al catálogo común?
- ¿Cómo se ve "como en Waby" en concreto? Falta precisar qué hace Waby al crear un ejercicio.

**Operación**
- Con el login abierto puede haber cuentas basura. ¿Alcanza con la revisión, o hace falta algo más?
- Los previews de PR se buildean en modo local, sin login ni Firestore, así que no sirven para probar nada de esto. Hay que decidir cómo se prueba antes de producción.
