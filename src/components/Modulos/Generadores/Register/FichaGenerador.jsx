import { useState } from "react";
import { AutoComplete } from "primereact/autocomplete";
import axios from "../../../api/axios";

const plantaVacia = () => ({
  denominacion: "", tipoPlanta: "", direccion: "", actividadEconomica: "", sector: "",
  tieneIga: false, institucionApruebaIga: "", fechaAprobacionIga: "",
  numeroResolucionIga: "", ubigeoId: "", coordenadasUtm: { norte: "", este: "", zona: "" },
});
const responsableVacio = () => ({
  nombreResponsable: "", dniResponsable: "", cargoResponsable: "",
  correoResponsable: "", telefonoResponsable: "", firmaResponsable: "",
});
const etiqueta = (u) => `${u.codigo} · ${u.distrito}, ${u.provincia}, ${u.departamento}`;

const Ubigeo = ({ value, onChange }) => {
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(
    typeof value === "object" && value ? { ...value, label: etiqueta(value) } : null,
  );
  const search = async ({ query }) => {
    try {
      const { data } = await axios.get("/certificaciones/getUbigeoPaginacion", {
        params: { page: 0, limit: 20, search: query, estado: "ACTIVO" },
      });
      setOptions((data.data || []).map((u) => ({ ...u, label: etiqueta(u) })));
    } catch {
      setOptions([]);
    }
  };
  return (
    <AutoComplete
      value={selected}
      suggestions={options}
      completeMethod={search}
      onChange={(e) => {
        if (e.value?._id) {
          setSelected(e.value);
          onChange(e.value._id);
        } else {
          // Mientras se escribe, PrimeReact entrega un texto y no una opción.
          // Debemos conservarlo para que el buscador no borre el input.
          setSelected(e.value || null);
          onChange("");
        }
      }}
      field="label"
      itemTemplate={(u) => u.label}
      dropdown
      forceSelection
      placeholder="Busca código, distrito, provincia o departamento"
      className="block mt-1 w-full"
      inputClassName="w-full rounded-lg border border-slate-300 p-2"
    />
  );
};

export default function FichaGenerador({ initial, onBack, onSaved }) {
  const editing = Boolean(initial?._id);
  const [form, setForm] = useState(() => ({
    razonSocial: initial?.razonSocial || "",
    ruc: initial?.ruc || "",
    correoElectronico: initial?.correoElectronico || "",
    telefono: initial?.telefono || "",
    representanteLegal: initial?.representanteLegal || "",
    dniRepresentante: initial?.dniRepresentante || "",
    plantas: initial?.plantas?.length ? initial.plantas : [plantaVacia()],
    responsables: initial?.responsablesTecnicos?.length ? initial.responsablesTecnicos : [responsableVacio()],
  }));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const company = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const plant = (index, changes) => setForm((f) => ({
    ...f,
    plantas: f.plantas.map((p, i) => (i === index ? { ...p, ...changes } : p)),
  }));
  const person = (index, changes) => setForm((f) => ({
    ...f,
    responsables: f.responsables.map((p, i) => (i === index ? { ...p, ...changes } : p)),
  }));
  const removePlant = (index) => setForm((f) => ({ ...f, plantas: f.plantas.filter((_, i) => i !== index) }));
  const removePerson = (index) => setForm((f) => ({ ...f, responsables: f.responsables.filter((_, i) => i !== index) }));

  const readSignature = (index, event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 1024 * 1024) {
      setError("La firma debe ser PNG o JPG y pesar como máximo 1 MB.");
      event.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => person(index, { firmaResponsable: reader.result });
    reader.readAsDataURL(file);
  };

  const save = async (event) => {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = { ...form, responsablesTecnicos: form.responsables };
      const { data } = editing
        ? await axios.patch(`/manifesTower/generadores/${initial._id}/registro-directo`, payload)
        : await axios.post("/manifesTower/generadores/registro-directo", payload);
      onSaved?.(data.data);
      onBack();
    } catch (e) {
      setError(e.response?.data?.message || "No se pudo guardar el generador.");
    } finally {
      setSaving(false);
    }
  };

  const text = (label, value, change, type = "text", extra = {}) => (
    <label className="text-sm font-medium">
      {label}
      <input required type={type} value={value || ""} onChange={(e) => change(e.target.value)}
        className="block mt-1 w-full rounded-lg border border-slate-300 p-2" {...extra} />
    </label>
  );

  return (
    <form onSubmit={save} className="max-w-5xl mx-auto p-6 bg-white rounded-xl shadow-md space-y-7">
      <button type="button" onClick={onBack} className="text-blue-700 text-sm underline">Volver a generadores</button>
      <div>
        <h2 className="text-xl font-bold">{editing ? "Editar generador" : "Registrar generador"}</h2>
        <p className="text-sm text-slate-600">
          {editing ? "Actualiza plantas, responsables y firmas del generador vinculado." : "El generador quedará activo y vinculado inmediatamente."}
        </p>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <h3 className="sm:col-span-2 font-bold">Empresa y representante</h3>
        {text("Razón social", form.razonSocial, (v) => company("razonSocial", v))}
        {text("RUC", form.ruc, (v) => company("ruc", v), "text", { maxLength: 11, pattern: "[0-9]{11}", disabled: editing })}
        {text("Correo electrónico", form.correoElectronico, (v) => company("correoElectronico", v), "email")}
        {text("Teléfono", form.telefono, (v) => company("telefono", v), "tel")}
        {text("Representante legal", form.representanteLegal, (v) => company("representanteLegal", v))}
        {text("DNI representante", form.dniRepresentante, (v) => company("dniRepresentante", v))}
      </section>

      <section>
        <div className="mb-3 flex justify-between">
          <h3 className="font-bold">Plantas</h3>
          <button type="button" onClick={() => setForm((f) => ({ ...f, plantas: [...f.plantas, plantaVacia()] }))} className="text-blue-700 text-sm font-semibold">+ Añadir planta</button>
        </div>
        <div className="space-y-4">
          {form.plantas.map((p, i) => (
            <div key={i} className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2 flex justify-between">
                <b>Planta {i + 1}</b>
                {form.plantas.length > 1 && <button type="button" className="text-red-600 text-sm" onClick={() => removePlant(i)}>Quitar</button>}
              </div>
              {text("Denominación", p.denominacion, (v) => plant(i, { denominacion: v }))}
              {text("Tipo de planta", p.tipoPlanta, (v) => plant(i, { tipoPlanta: v }))}
              {text("Dirección", p.direccion, (v) => plant(i, { direccion: v }))}
              {text("Actividad económica", p.actividadEconomica, (v) => plant(i, { actividadEconomica: v }))}
              {text("Sector / Subsector", p.sector, (v) => plant(i, { sector: v }))}
              <label className="text-sm font-medium">Ubigeo<Ubigeo value={p.ubigeoId} onChange={(v) => plant(i, { ubigeoId: v })} /></label>
              {text("Norte UTM", p.coordenadasUtm?.norte, (v) => plant(i, { coordenadasUtm: { ...p.coordenadasUtm, norte: v } }))}
              {text("Este UTM", p.coordenadasUtm?.este, (v) => plant(i, { coordenadasUtm: { ...p.coordenadasUtm, este: v } }))}
              {text("Zona UTM", p.coordenadasUtm?.zona, (v) => plant(i, { coordenadasUtm: { ...p.coordenadasUtm, zona: v } }))}
              <label className="flex gap-2 items-center text-sm font-medium">
                <input type="checkbox" checked={Boolean(p.tieneIga)} onChange={(e) => plant(i, { tieneIga: e.target.checked })} />
                Cuenta con IGA aprobado
              </label>
              {p.tieneIga && <>
                {text("Institución que aprueba", p.institucionApruebaIga, (v) => plant(i, { institucionApruebaIga: v }))}
                {text("Fecha de aprobación", p.fechaAprobacionIga, (v) => plant(i, { fechaAprobacionIga: v }), "date")}
                {text("N° de resolución", p.numeroResolucionIga, (v) => plant(i, { numeroResolucionIga: v }))}
              </>}
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex justify-between">
          <h3 className="font-bold">Responsables técnicos</h3>
          <button type="button" onClick={() => setForm((f) => ({ ...f, responsables: [...f.responsables, responsableVacio()] }))} className="text-blue-700 text-sm font-semibold">+ Añadir responsable</button>
        </div>
        <div className="space-y-4">
          {form.responsables.map((r, i) => (
            <div key={r._id || i} className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
              <div className="sm:col-span-2 flex justify-between">
                <b>Responsable {i + 1}</b>
                {form.responsables.length > 1 && <button type="button" className="text-red-600 text-sm" onClick={() => removePerson(i)}>Quitar</button>}
              </div>
              {text("Nombre completo", r.nombreResponsable, (v) => person(i, { nombreResponsable: v }))}
              {text("DNI", r.dniResponsable, (v) => person(i, { dniResponsable: v }))}
              {text("Cargo", r.cargoResponsable, (v) => person(i, { cargoResponsable: v }))}
              {text("Correo", r.correoResponsable, (v) => person(i, { correoResponsable: v }), "email")}
              {text("Teléfono", r.telefonoResponsable, (v) => person(i, { telefonoResponsable: v }), "tel")}
              <label className="text-sm font-medium">
                Firma PNG/JPG
                <input type="file" accept="image/png,image/jpeg" required={!r.firmaResponsable} onChange={(e) => readSignature(i, e)} className="block mt-1 w-full text-sm" />
                {r.firmaResponsable && <span className="text-xs text-green-700">Firma cargada</span>}
              </label>
            </div>
          ))}
        </div>
      </section>

      {error && <p className="text-red-700 text-sm">{error}</p>}
      <button disabled={saving} className="rounded-lg bg-blue-700 px-5 py-3 text-white disabled:opacity-50">
        {saving ? "Guardando…" : editing ? "Guardar cambios" : "Registrar generador"}
      </button>
    </form>
  );
}
