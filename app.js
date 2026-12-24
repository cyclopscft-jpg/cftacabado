
// =====================================================
// CFT MANAGER - PROYECCIÓN DE VENCIMIENTOS
// Proyección fija de S/100 por alumno
// Consulta de solo lectura a Supabase
// =====================================================

(function () {

    function iniciarProyeccionVencimientos() {

        const resumen = document.getElementById("pantallaInicio");

        if (!resumen || typeof supabaseClient === "undefined") {
            return;
        }

        // Buscar tarjeta de proyección
        let acceso = document.getElementById("cftProyeccionAcceso");

        if (!acceso) {
            acceso = [...resumen.querySelectorAll(".card")]
                .find(card =>
                    (card.innerText || "")
                        .toLowerCase()
                        .includes("proyección de vencimientos")
                );
        }

        // Crear tarjeta si no existe
        if (!acceso) {
            acceso = document.createElement("div");
            acceso.className = "card";
            acceso.innerHTML = `
                <div style="padding:20px;cursor:pointer">
                    <h3>📅 Proyección de vencimientos</h3>
                    <p>
                        Consulta cuántos alumnos renuevan cada mes
                        y cuánto representan sus membresías.
                    </p>
                    <strong style="color:#ff6900">
                        Ver proyección mensual →
                    </strong>
                </div>
            `;
        }

        acceso.id = "cftProyeccionAcceso";
        acceso.style.cursor = "pointer";
        acceso.style.marginTop = "12px";
        acceso.style.marginBottom = "16px";

        // Ubicar debajo de Ingresos del mes
        const ingresos = [...resumen.querySelectorAll(".card")]
            .find(card =>
                (card.innerText || "")
                    .toLowerCase()
                    .includes("ingresos del mes")
            );

        if (ingresos) {
            ingresos.insertAdjacentElement("afterend", acceso);
        }

        // Crear ventana
        let panel = document.getElementById("cftProyeccionPanel");

        if (!panel) {
            panel = document.createElement("div");
            panel.id = "cftProyeccionPanel";

            panel.style.cssText = `
                display:none;
                position:fixed;
                inset:0;
                z-index:99999;
                background:rgba(0,0,0,.88);
                padding:18px;
                overflow-y:auto;
                box-sizing:border-box;
                font-family:Inter,Arial,sans-serif;
            `;

            panel.innerHTML = `
                <div style="
                    max-width:700px;
                    margin:35px auto;
                    background:#151515;
                    border:1px solid #333;
                    border-radius:18px;
                    padding:22px;
                    color:white;
                    box-sizing:border-box;
                ">
                    <div style="
                        display:flex;
                        justify-content:space-between;
                        align-items:center;
                        gap:12px;
                    ">
                        <h2 style="margin:0;font-size:21px">
                            📊 Proyección de renovaciones
                        </h2>

                        <button id="cftCerrarProyeccion"
                            style="
                                background:#292929;
                                color:white;
                                border:0;
                                border-radius:8px;
                                padding:9px 13px;
                                cursor:pointer;
                            ">✕</button>
                    </div>

                    <p style="color:#aaa;font-size:13px;line-height:1.5">
                        Alumnos que actualmente figuran como activos.
                        Proyección estimada de S/100 por alumno,
                        independientemente del monto de su último pago.
                    </p>

                    <div id="cftListaProyeccion">
                        Cargando información...
                    </div>
                </div>
            `;

            document.body.appendChild(panel);
        }

        // Cerrar panel
        document.getElementById("cftCerrarProyeccion")
            .onclick = function () {
                panel.style.display = "none";
            };

        // Interpretar fechas
        function interpretarFecha(valor) {

            if (!valor) return null;

            const texto = String(valor).trim().split("T")[0];
            let partes;

            if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(texto)) {
                partes = texto.split("-");

                const fecha = new Date(
                    Number(partes[0]),
                    Number(partes[1]) - 1,
                    Number(partes[2])
                );

                if (
                    fecha.getFullYear() !== Number(partes[0]) ||
                    fecha.getMonth() !== Number(partes[1]) - 1 ||
                    fecha.getDate() !== Number(partes[2])
                ) return null;

                return fecha;
            }

            partes = texto.split(/[/-]/);

            if (partes.length !== 3) return null;

            let dia = Number(partes[0]);
            let mes = Number(partes[1]);
            let anio = Number(partes[2]);

            if (anio < 100) anio += 2000;

            const fecha = new Date(anio, mes - 1, dia);

            if (
                fecha.getFullYear() !== anio ||
                fecha.getMonth() !== mes - 1 ||
                fecha.getDate() !== dia
            ) return null;

            return fecha;
        }

        // Evitar problemas con caracteres HTML
        function escapar(texto) {
            return String(texto ?? "").replace(/[&<>"']/g, letra => ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            })[letra]);
        }

        const nombresMeses = [
            "Enero", "Febrero", "Marzo", "Abril",
            "Mayo", "Junio", "Julio", "Agosto",
            "Septiembre", "Octubre", "Noviembre", "Diciembre"
        ];

        // =====================================================
        // CARGAR DATOS DE PROYECCIÓN
        // =====================================================

        async function cargarDatosProyeccion() {

            const lista = document.getElementById("cftListaProyeccion");

            lista.innerHTML = `
                <p style="color:#aaa">Cargando alumnos...</p>
            `;

            const { data: alumnos, error } = await supabaseClient
                .from("Alumnos")
                .select('id, NOMBRE, "FECHA VENCIMIENTO", DURACIONPLAN');

            if (error) {
                console.error("Error en proyección:", error);

                lista.innerHTML = `
                    <p style="color:#ff7777">
                        No se pudo cargar la información.
                        ${escapar(error.message)}
                    </p>
                `;
                return;
            }

            const grupos = {};

            (alumnos || []).forEach(alumno => {

                const estado = obtenerEstadoMembresia(
                    alumno["FECHA VENCIMIENTO"]
                );

                if (!estado || estado.clase !== "activo") return;

                const fecha = interpretarFecha(
                    alumno["FECHA VENCIMIENTO"]
                );

                if (!fecha) return;

                const anio = fecha.getFullYear();
                const mes = fecha.getMonth();

                const clave =
                    `${anio}-${String(mes + 1).padStart(2, "0")}`;

                if (!grupos[clave]) {
                    grupos[clave] = {
                        anio,
                        mes,
                        alumnos: [],
                        total: 0
                    };
                }

                // PROYECCIÓN FIJA: S/100 POR ALUMNO
                const monto = 100;

                grupos[clave].alumnos.push({
                    nombre: alumno.NOMBRE || "Sin nombre",
                    fecha,
                    monto
                });

                grupos[clave].total += 100;
            });

            const claves = Object.keys(grupos).sort();

            if (!claves.length) {
                lista.innerHTML = `
                    <p style="color:#aaa">
                        No hay vencimientos de alumnos activos para proyectar.
                    </p>
                `;
                return;
            }

            let mesAbierto = null;

            // Dibujar meses y alumnos
            function dibujar() {

                lista.innerHTML = claves.map(clave => {

                    const grupo = grupos[clave];

                    const titulo =
                        nombresMeses[grupo.mes] + " " + grupo.anio;

                    const abierto = mesAbierto === clave;

                    const detalle = abierto
                        ? `
                            <div style="
                                padding:12px;
                                background:#101010;
                                border-radius:10px;
                                margin-top:8px;
                            ">
                                ${grupo.alumnos
                                    .sort((a, b) => a.fecha - b.fecha)
                                    .map(alumno => `
                                        <div style="
                                            display:flex;
                                            justify-content:space-between;
                                            align-items:center;
                                            gap:10px;
                                            padding:12px 4px;
                                            border-bottom:1px solid #292929;
                                            font-size:13px;
                                        ">
                                            <div>
                                                <strong>
                                                    ${escapar(alumno.nombre)}
                                                </strong>

                                                <div style="
                                                    color:#999;
                                                    margin-top:5px
                                                ">
                                                    Vence:
                                                    ${String(alumno.fecha.getDate()).padStart(2, "0")}/${String(alumno.fecha.getMonth() + 1).padStart(2, "0")}/${alumno.fecha.getFullYear()}
                                                </div>
                                            </div>

                                            <strong style="
                                                color:#ff7900;
                                                white-space:nowrap
                                            ">
                                                S/100.00
                                            </strong>
                                        </div>
                                    `).join("")}
                            </div>
                        `
                        : "";

                    return `
                        <div style="
                            margin-top:10px;
                            background:#202020;
                            border:1px solid #333;
                            border-radius:12px;
                            padding:15px;
                        ">
                            <div
                                data-mes="${clave}"
                                style="
                                    display:flex;
                                    justify-content:space-between;
                                    align-items:center;
                                    gap:10px;
                                    cursor:pointer;
                                "
                            >
                                <div>
                                    <strong>${titulo}</strong>

                                    <div style="
                                        color:#aaa;
                                        font-size:12px;
                                        margin-top:5px
                                    ">
                                        ${grupo.alumnos.length} alumnos
                                    </div>
                                </div>

                                <div style="text-align:right">
                                    <strong style="color:#ff7900">
                                        S/${grupo.total.toFixed(2)}
                                    </strong>

                                    <div style="
                                        color:#aaa;
                                        font-size:12px
                                    ">
                                        ${abierto ? "▲" : "▼"}
                                    </div>
                                </div>
                            </div>

                            ${detalle}
                        </div>
                    `;
                }).join("");

                // Abrir y cerrar meses
                lista.querySelectorAll("[data-mes]").forEach(boton => {

                    boton.addEventListener("click", function () {

                        const clave = this.dataset.mes;

                        mesAbierto =
                            mesAbierto === clave ? null : clave;

                        dibujar();
                    });
                });
            }

            dibujar();
        }

        // Abrir proyección
        acceso.onclick = async function () {
            panel.style.display = "block";
            await cargarDatosProyeccion();
        };
    }

    // Inicializar cuando la página esté lista
    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            iniciarProyeccionVencimientos
        );

    } else {

        iniciarProyeccionVencimientos();
    }

    // Reintentar por si Resumen se carga después
    setTimeout(iniciarProyeccionVencimientos, 700);

})();
