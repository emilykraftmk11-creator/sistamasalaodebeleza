"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { api, ApiError } from "@/lib/api";

type View =
  | "dashboard"
  | "customers"
  | "employees"
  | "specialties"
  | "categories"
  | "services"
  | "appointments"
  | "attendances"
  | "history";

type Employee = {
  id: number;
  name: string;
  email: string;
  position: string;
  is_active: boolean;
  specialty_ids: number[];
};

type Customer = { id: number; name: string; phone: string; email: string | null };
type Specialty = { id: number; name: string };
type Category = { id: number; name: string; description: string };
type Service = {
  id: number;
  name: string;
  description: string;
  duration_minutes: number;
  price: string;
  category_id: number;
  category_name: string;
  specialty_ids: number[];
};
type AppointmentItem = {
  id: number;
  service_id: number;
  service_name: string;
  employee_id: number;
  employee_name: string;
  starts_at: string;
  ends_at: string;
  status: string;
};
type Appointment = {
  id: number;
  customer_id: number;
  customer_name: string;
  scheduled_at: string;
  status: "pending" | "confirmed" | "cancelled";
  notes: string;
  items: AppointmentItem[];
};
type Attendance = {
  id: number;
  appointment_id: number;
  customer_id: number;
  customer_name: string;
  performed_at: string;
  status: "in_progress" | "completed";
  notes: string;
  items: AppointmentItem[];
};
type EmployeeSession = Pick<Employee, "id" | "name" | "email" | "position">;
type DataSet = {
  customers: Customer[];
  employees: Employee[];
  specialties: Specialty[];
  categories: Category[];
  services: Service[];
  appointments: Appointment[];
  attendances: Attendance[];
  history: Attendance[];
};
type FieldValue = string | boolean | string[];
type FieldConfig = {
  name: string;
  label: string;
  type?: "text" | "email" | "number" | "textarea" | "password" | "checkbox" | "select" | "multiselect";
  required?: boolean;
  options?: { id: number; name: string }[];
};
type CatalogRecord = { id: number; [key: string]: unknown };

const EMPTY_DATA: DataSet = {
  customers: [],
  employees: [],
  specialties: [],
  categories: [],
  services: [],
  appointments: [],
  attendances: [],
  history: [],
};

const NAV_ITEMS: { id: View; label: string; group: string }[] = [
  { id: "dashboard", label: "Visão geral", group: "Início" },
  { id: "appointments", label: "Agendamentos", group: "Rotina" },
  { id: "attendances", label: "Atendimentos", group: "Rotina" },
  { id: "history", label: "Histórico", group: "Rotina" },
  { id: "customers", label: "Clientes", group: "Cadastros" },
  { id: "employees", label: "Funcionários", group: "Cadastros" },
  { id: "specialties", label: "Especialidades", group: "Cadastros" },
  { id: "categories", label: "Categorias", group: "Cadastros" },
  { id: "services", label: "Serviços", group: "Cadastros" },
];

const VIEW_TITLES: Record<View, string> = {
  dashboard: "Visão geral",
  customers: "Clientes",
  employees: "Funcionários",
  specialties: "Especialidades",
  categories: "Categorias",
  services: "Serviços",
  appointments: "Agendamentos",
  attendances: "Atendimentos",
  history: "Histórico de atendimentos",
};

function messageFrom(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Ocorreu um erro inesperado.";
}

function formatDate(value: string): string {
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatCurrency(value: string | number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value));
}

function LoginPanel({
  bootstrapRequired,
  onAuthenticated,
}: {
  bootstrapRequired: boolean;
  onAuthenticated: (token: string, employee: EmployeeSession) => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [position, setPosition] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const path = bootstrapRequired ? "/auth/bootstrap" : "/auth/login";
      const body = bootstrapRequired
        ? { name, phone, email, position, password }
        : { email, password };
      const result = await api.post<{
        access_token: string;
        employee: EmployeeSession;
      }>(path, body);
      onAuthenticated(result.access_token, result.employee);
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="brand-mark">B</div>
        <p className="eyebrow">BeautyManager</p>
        <h1>{bootstrapRequired ? "Configure o primeiro acesso" : "Bem-vinda de volta"}</h1>
        <p className="muted">
          {bootstrapRequired
            ? "Cadastre o primeiro funcionário para liberar o sistema."
            : "Entre com seu e-mail e senha de funcionário."}
        </p>
        <form className="form-stack" onSubmit={submit}>
          {bootstrapRequired && (
            <>
              <label>
                Nome completo
                <input value={name} onChange={(event) => setName(event.target.value)} required />
              </label>
              <label>
                Cargo
                <input value={position} onChange={(event) => setPosition(event.target.value)} required />
              </label>
              <label>
                Telefone
                <input value={phone} onChange={(event) => setPhone(event.target.value)} />
              </label>
            </>
          )}
          <label>
            E-mail
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label>
            Senha
            <input
              type="password"
              autoComplete={bootstrapRequired ? "new-password" : "current-password"}
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary button-wide" disabled={busy}>
            {busy ? "Aguarde..." : bootstrapRequired ? "Criar primeiro acesso" : "Entrar"}
          </button>
        </form>
        <p className="auth-footnote">Acesso reservado à equipe do salão.</p>
      </section>
    </main>
  );
}

function Dashboard({
  data,
  employee,
  onNavigate,
}: {
  data: DataSet;
  employee: EmployeeSession;
  onNavigate: (view: View) => void;
}) {
  const [now, setNow] = useState<number>();
  useEffect(() => {
    const timer = window.setTimeout(() => setNow(Date.now()), 0);
    return () => window.clearTimeout(timer);
  }, []);
  const activeAppointments = data.appointments.filter(
    (appointment) => appointment.status !== "cancelled",
  );
  const upcoming = activeAppointments
    .filter((appointment) => now === undefined || new Date(appointment.scheduled_at).getTime() >= now)
    .sort(
      (left, right) =>
        new Date(left.scheduled_at).getTime() - new Date(right.scheduled_at).getTime(),
    )
    .slice(0, 4);

  return (
    <div className="page-stack">
      <section className="welcome-panel">
        <div>
          <p className="eyebrow">Seu salão, em boas mãos</p>
          <h2>Olá, {employee.name.split(" ")[0]}.</h2>
          <p>Tenha uma visão clara da rotina e dos serviços do salão.</p>
        </div>
        <button className="button button-light" onClick={() => onNavigate("appointments")}>
          Novo agendamento
        </button>
      </section>
      <section className="stat-grid" aria-label="Resumo do salão">
        <StatCard label="Clientes" value={data.customers.length} detail="cadastrados" />
        <StatCard
          label="Equipe ativa"
          value={data.employees.filter((item) => item.is_active).length}
          detail="profissionais"
        />
        <StatCard label="Serviços" value={data.services.length} detail="no catálogo" />
        <StatCard label="Agendamentos" value={activeAppointments.length} detail="em aberto ou confirmados" />
      </section>
      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Agenda</p>
            <h3>Próximos agendamentos</h3>
          </div>
          <button className="button button-secondary" onClick={() => onNavigate("appointments")}>
            Ver agenda
          </button>
        </div>
        {upcoming.length ? (
          <div className="appointment-list">
            {upcoming.map((appointment) => (
              <div className="appointment-row" key={appointment.id}>
                <div className="date-chip">
                  <strong>{new Date(appointment.scheduled_at).toLocaleDateString("pt-BR", { day: "2-digit" })}</strong>
                  <span>{new Date(appointment.scheduled_at).toLocaleDateString("pt-BR", { month: "short" })}</span>
                </div>
                <div className="row-main">
                  <strong>{appointment.customer_name}</strong>
                  <span>{appointment.items.map((item) => item.service_name).join(" · ")}</span>
                </div>
                <div className="row-meta">
                  <span>{new Date(appointment.scheduled_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                  <StatusBadge status={appointment.status} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="Sua agenda está livre" detail="Cadastre um agendamento para começar." />
        )}
      </section>
      <section className="quick-links">
        <button className="quick-link" onClick={() => onNavigate("customers")}>
          <span className="quick-number">01</span><strong>Cadastrar cliente</strong><span>Manter contatos e histórico</span>
        </button>
        <button className="quick-link" onClick={() => onNavigate("services")}>
          <span className="quick-number">02</span><strong>Organizar serviços</strong><span>Preços, duração e categoria</span>
        </button>
        <button className="quick-link" onClick={() => onNavigate("attendances")}>
          <span className="quick-number">03</span><strong>Registrar atendimento</strong><span>Acompanhar serviços realizados</span>
        </button>
      </section>
    </div>
  );
}

function StatCard({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <article className="stat-card">
      <span>{label}</span>
      <strong>{value.toString().padStart(2, "0")}</strong>
      <small>{detail}</small>
    </article>
  );
}

function StatusBadge({ status }: { status: string }) {
  const labels: Record<string, string> = {
    pending: "Pendente",
    confirmed: "Confirmado",
    cancelled: "Cancelado",
    in_progress: "Em andamento",
    completed: "Concluído",
    scheduled: "Agendado",
  };
  return <span className={`status-badge status-${status}`}>{labels[status] ?? status}</span>;
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="empty-state">
      <span className="empty-orbit">✦</span>
      <strong>{title}</strong>
      <span>{detail}</span>
    </div>
  );
}

const FIELD_SETS: Record<Exclude<View, "dashboard" | "appointments" | "attendances" | "history">, FieldConfig[]> = {
  customers: [
    { name: "name", label: "Nome", required: true },
    { name: "phone", label: "Telefone", required: true },
    { name: "email", label: "E-mail", type: "email" },
  ],
  employees: [
    { name: "name", label: "Nome", required: true },
    { name: "position", label: "Cargo", required: true },
    { name: "phone", label: "Telefone" },
    { name: "email", label: "E-mail", type: "email", required: true },
    { name: "password", label: "Senha (mínimo 8 caracteres)", type: "password" },
    { name: "specialty_ids", label: "Especialidades", type: "multiselect", options: [] },
    { name: "is_active", label: "Funcionário ativo", type: "checkbox" },
  ],
  specialties: [{ name: "name", label: "Nome", required: true }],
  categories: [
    { name: "name", label: "Nome", required: true },
    { name: "description", label: "Descrição", type: "textarea" },
  ],
  services: [
    { name: "name", label: "Nome", required: true },
    { name: "description", label: "Descrição", type: "textarea" },
    { name: "category_id", label: "Categoria", type: "select", options: [], required: true },
    { name: "duration_minutes", label: "Duração (minutos)", type: "number", required: true },
    { name: "price", label: "Preço (R$)", type: "number", required: true },
    { name: "specialty_ids", label: "Especialidades necessárias", type: "multiselect", options: [] },
  ],
};

function initialValues(fields: FieldConfig[], record?: CatalogRecord): Record<string, FieldValue> {
  return Object.fromEntries(
    fields.map((field) => {
      const current = record?.[field.name];
      if (field.type === "checkbox") {
        return [field.name, current === undefined ? field.name === "is_active" : current === true];
      }
      if (field.type === "multiselect") {
        return [field.name, Array.isArray(current) ? current.map(String) : []];
      }
      return [field.name, current === undefined || current === null ? "" : String(current)];
    }),
  );
}

function toPayload(fields: FieldConfig[], values: Record<string, FieldValue>, editing: boolean) {
  const payload: Record<string, string | number | boolean | number[]> = {};
  for (const field of fields) {
    const value = values[field.name];
    if (field.name === "password" && editing && value === "") continue;
    if (field.type === "checkbox") payload[field.name] = value === true;
    else if (field.type === "multiselect") payload[field.name] = Array.isArray(value) ? value.map(Number) : [];
    else if (field.type === "number") {
      payload[field.name] = field.name === "duration_minutes" ? Number.parseInt(String(value), 10) : Number(value);
    } else payload[field.name] = String(value);
  }
  return payload;
}

function CatalogPage({
  view,
  data,
  token,
  onSaved,
  onDeleted,
}: {
  view: Exclude<View, "dashboard" | "appointments" | "attendances" | "history">;
  data: DataSet;
  token: string;
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [editing, setEditing] = useState<CatalogRecord | undefined>();
  const [values, setValues] = useState<Record<string, FieldValue>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const fields = useMemo(() => {
    const configured = FIELD_SETS[view].map((field) => {
      if (field.name === "specialty_ids") {
        return { ...field, options: data.specialties };
      }
      if (field.name === "category_id") {
        return { ...field, options: data.categories };
      }
      return field;
    });
    if (view === "employees" && editing) {
      return configured.map((field) =>
        field.name === "password" ? { ...field, required: false } : field,
      );
    }
    if (view === "employees") {
      return configured.map((field) =>
        field.name === "password" ? { ...field, required: true } : field,
      );
    }
    return configured;
  }, [data.categories, data.specialties, editing, view]);

  const records = data[view] as CatalogRecord[];

  function startCreate() {
    setEditing(undefined);
    setValues(initialValues(fields));
    setFormError("");
  }

  function startEdit(record: CatalogRecord) {
    setEditing(record);
    setValues(initialValues(fields, record));
    setFormError("");
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const body = toPayload(fields, values, Boolean(editing));
      const path = `/${view}${editing ? `/${editing.id}` : ""}`;
      if (editing) await api.patch(path, body, token);
      else await api.post(path, body, token);
      setEditing(undefined);
      setValues(initialValues(fields));
      await onSaved();
    } catch (error) {
      setFormError(messageFrom(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove(record: CatalogRecord) {
    if (!window.confirm(`Remover "${String(record.name ?? "")}"?`)) return;
    try {
      await api.delete(`/${view}/${record.id}`, token);
      await onDeleted();
    } catch (error) {
      setFormError(messageFrom(error));
    }
  }

  return (
    <div className="content-grid">
      <section className="panel catalog-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Cadastros</p>
            <h3>{VIEW_TITLES[view]} cadastrados</h3>
          </div>
          <button className="button button-primary" onClick={startCreate}>Adicionar</button>
        </div>
        {formError && <p className="notice notice-error" role="alert">{formError}</p>}
        {records.length ? (
          <div className="record-list">
            {records.map((record) => (
              <article className="record-row" key={record.id}>
                <div className="record-main">
                  <strong>{String(record.name ?? "Sem nome")}</strong>
                  <RecordDetails record={record} view={view} />
                </div>
                <div className="record-actions">
                  {view === "employees" && (
                    <span className={`status-badge ${record.is_active ? "status-confirmed" : "status-cancelled"}`}>
                      {record.is_active ? "Ativo" : "Inativo"}
                    </span>
                  )}
                  <button className="text-button" onClick={() => startEdit(record)}>Editar</button>
                  <button className="text-button text-danger" onClick={() => void remove(record)}>Remover</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="Nenhum cadastro ainda" detail={`Adicione o primeiro item de ${VIEW_TITLES[view].toLowerCase()}.`} />
        )}
      </section>
      <section className="panel form-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">{editing ? "Atualização" : "Novo registro"}</p>
            <h3>{editing ? "Editar cadastro" : `Adicionar ${VIEW_TITLES[view].toLowerCase()}`}</h3>
          </div>
          {editing && <button className="text-button" onClick={startCreate}>Limpar</button>}
        </div>
        <form className="form-stack" onSubmit={save}>
          {fields.map((field) => (
            <FormField
              key={field.name}
              field={field}
              value={values[field.name] ?? (field.type === "checkbox" ? false : "")}
              onChange={(value) => setValues((current) => ({ ...current, [field.name]: value }))}
            />
          ))}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <button className="button button-primary button-wide" disabled={busy}>
            {busy ? "Salvando..." : editing ? "Salvar alterações" : "Salvar cadastro"}
          </button>
        </form>
      </section>
    </div>
  );
}

function FormField({
  field,
  value,
  onChange,
}: {
  field: FieldConfig;
  value: FieldValue;
  onChange: (value: FieldValue) => void;
}) {
  if (field.type === "checkbox") {
    return (
      <label className="checkbox-field">
        <input type="checkbox" checked={value === true} onChange={(event) => onChange(event.target.checked)} />
        <span>{field.label}</span>
      </label>
    );
  }
  if (field.type === "textarea") {
    return (
      <label>{field.label}<textarea rows={3} value={String(value)} required={field.required} onChange={(event) => onChange(event.target.value)} /></label>
    );
  }
  if (field.type === "select") {
    return (
      <label>{field.label}
        <select value={String(value)} required={field.required} onChange={(event) => onChange(event.target.value)}>
          <option value="">Selecione</option>
          {field.options?.map((option) => <option value={option.id} key={option.id}>{option.name}</option>)}
        </select>
      </label>
    );
  }
  if (field.type === "multiselect") {
    return (
      <label>{field.label}
        <select
          multiple
          value={Array.isArray(value) ? value : []}
          onChange={(event) => onChange(Array.from(event.target.selectedOptions, (option) => option.value))}
        >
          {field.options?.map((option) => <option value={option.id} key={option.id}>{option.name}</option>)}
        </select>
        <small className="field-hint">Use Ctrl (Windows) ou Command (Mac) para selecionar mais de uma opção.</small>
      </label>
    );
  }
  return (
    <label>{field.label}
      <input
        type={field.type ?? "text"}
        min={field.type === "number" ? 0 : undefined}
        step={field.name === "price" ? "0.01" : field.type === "number" ? "1" : undefined}
        value={String(value)}
        required={field.required}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function RecordDetails({
  record,
  view,
}: {
  record: CatalogRecord;
  view: Exclude<View, "dashboard" | "appointments" | "attendances" | "history">;
}) {
  if (view === "customers") {
    return <span>{String(record.phone)}{record.email ? ` · ${String(record.email)}` : ""}</span>;
  }
  if (view === "employees") {
    const specialties = Array.isArray(record.specialties)
      ? record.specialties.map((item) => (item as Specialty).name).join(", ")
      : "";
    return <span>{String(record.position)}{specialties ? ` · ${specialties}` : ""}</span>;
  }
  if (view === "services") {
    return <span>{String(record.category_name)} · {String(record.duration_minutes)} min · {formatCurrency(String(record.price))}</span>;
  }
  return <span>{String(record.description ?? (view === "specialties" ? "Especialidade profissional" : "Categoria de serviços"))}</span>;
}

function AppointmentPage({ data, token, onChanged }: { data: DataSet; token: string; onChanged: () => Promise<void> }) {
  const [editingAppointmentId, setEditingAppointmentId] = useState<number | null>(null);
  const [customerId, setCustomerId] = useState("");
  const [notes, setNotes] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [items, setItems] = useState<{ service_id: number; employee_id: number; starts_at: string }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const availabilityKey = serviceId && startsAt ? `${serviceId}:${startsAt}` : "";
  const [availabilityResult, setAvailabilityResult] = useState<{
    key: string;
    employees: { id: number; name: string }[];
  }>({ key: "", employees: [] });
  useEffect(() => {
    if (!availabilityKey) return;
    const query = new URLSearchParams({ service_id: serviceId, starts_at: startsAt });
    let active = true;
    api.get<{ id: number; name: string }[]>(`/availability?${query}`, token)
      .then((employees) => {
        if (active) setAvailabilityResult({ key: availabilityKey, employees });
      })
      .catch((availabilityError: unknown) => {
        if (active) setError(messageFrom(availabilityError));
      });
    return () => { active = false; };
  }, [availabilityKey, serviceId, startsAt, token]);
  const availableEmployees =
    availabilityResult.key === availabilityKey ? availabilityResult.employees : [];

  async function createAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!items.length) {
      setError("Adicione pelo menos um serviço ao agendamento.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        customer_id: Number(customerId),
        notes,
        items,
      };
      if (editingAppointmentId) {
        await api.patch(`/appointments/${editingAppointmentId}`, payload, token);
      } else {
        await api.post("/appointments", payload, token);
      }
      clearForm();
      setCustomerId("");
      await onChanged();
    } catch (requestError) {
      setError(messageFrom(requestError));
    } finally {
      setBusy(false);
    }
  }

  function clearForm() {
    setEditingAppointmentId(null);
    setCustomerId("");
    setNotes("");
    setItems([]);
    setServiceId("");
    setStartsAt("");
    setEmployeeId("");
  }

  function editAppointment(appointment: Appointment) {
    setEditingAppointmentId(appointment.id);
    setCustomerId(String(appointment.customer_id));
    setNotes(appointment.notes);
    setItems(
      appointment.items.map((item) => ({
        service_id: item.service_id,
        employee_id: item.employee_id,
        starts_at: item.starts_at.slice(0, 16),
      })),
    );
    setError("");
  }

  function addItem() {
    if (!serviceId || !startsAt || !employeeId) {
      setError("Escolha um serviço, horário e profissional disponível.");
      return;
    }
    const item = {
      service_id: Number(serviceId),
      employee_id: Number(employeeId),
      starts_at: startsAt,
    };
    if (items.some((current) => current.service_id === item.service_id && current.starts_at === item.starts_at && current.employee_id === item.employee_id)) {
      setError("Este item já foi adicionado.");
      return;
    }
    setItems((current) => [...current, item]);
    setError("");
    setServiceId("");
    setStartsAt("");
    setEmployeeId("");
  }

  async function updateStatus(appointmentId: number, status: "confirm" | "cancel") {
    setError("");
    try {
      await api.post(`/appointments/${appointmentId}/${status}`, {}, token);
      await onChanged();
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  return (
    <div className="page-stack">
      <div className="content-grid">
        <section className="panel">
          <div className="panel-heading">
            <div><p className="eyebrow">Agenda</p><h3>Agendamentos</h3></div>
            <span className="count-pill">{data.appointments.length} registros</span>
          </div>
          {error && <p className="notice notice-error" role="alert">{error}</p>}
          {data.appointments.length ? (
            <div className="appointment-list">
              {data.appointments.map((appointment) => (
                <article className="appointment-card" key={appointment.id}>
                  <div className="appointment-card-top">
                    <div><strong>{appointment.customer_name}</strong><span>{formatDate(appointment.scheduled_at)}</span></div>
                    <StatusBadge status={appointment.status} />
                  </div>
                  <div className="appointment-services">
                    {appointment.items.map((item) => (
                      <div className="service-line" key={item.id}>
                        <span>{item.service_name}</span>
                        <small>{formatDate(item.starts_at)} · {item.employee_name}</small>
                      </div>
                    ))}
                  </div>
                  {appointment.notes && <p className="muted">{appointment.notes}</p>}
                  {appointment.status === "pending" && (
                    <div className="button-row">
                      <button className="button button-primary" onClick={() => void updateStatus(appointment.id, "confirm")}>Confirmar</button>
                      <button className="button button-secondary" onClick={() => void updateStatus(appointment.id, "cancel")}>Cancelar</button>
                      <button className="button button-secondary" onClick={() => editAppointment(appointment)}>Editar</button>
                    </div>
                  )}
                  {appointment.status === "confirmed" && (
                    <div className="button-row">
                      {!data.attendances.some((attendance) => attendance.appointment_id === appointment.id) && (
                        <button className="button button-secondary" onClick={() => editAppointment(appointment)}>Editar</button>
                      )}
                      <button className="text-button text-danger" onClick={() => void updateStatus(appointment.id, "cancel")}>Cancelar agendamento</button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          ) : <EmptyState title="Agenda sem registros" detail="Use o formulário para criar o primeiro agendamento." />}
        </section>
        <section className="panel form-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">{editingAppointmentId ? "Atualização" : "Novo registro"}</p><h3>{editingAppointmentId ? "Editar agendamento" : "Agendar serviços"}</h3></div>
            {editingAppointmentId && <button className="text-button" onClick={clearForm}>Cancelar edição</button>}
          </div>
          <form className="form-stack" onSubmit={createAppointment}>
            <label>Cliente
              <select value={customerId} onChange={(event) => setCustomerId(event.target.value)} required>
                <option value="">Selecione o cliente</option>
                {data.customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.name}</option>)}
              </select>
            </label>
            <div className="item-builder">
              <p className="field-title">Adicionar serviço</p>
              <label>Serviço
                <select value={serviceId} onChange={(event) => { setServiceId(event.target.value); setEmployeeId(""); }}>
                  <option value="">Selecione o serviço</option>
                  {data.services.map((service) => <option value={service.id} key={service.id}>{service.name} · {service.duration_minutes} min</option>)}
                </select>
              </label>
              <label>Data e horário de início
                <input type="datetime-local" value={startsAt} onChange={(event) => { setStartsAt(event.target.value); setEmployeeId(""); }} />
              </label>
              <label>Profissional disponível
                <select value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
                  <option value="">Selecione o profissional</option>
                  {availableEmployees.map((employee) => <option value={employee.id} key={employee.id}>{employee.name}</option>)}
                </select>
              </label>
              {serviceId && startsAt && !availableEmployees.length && <small className="field-hint">Nenhum profissional disponível para esse horário e serviço.</small>}
              <button className="button button-secondary button-wide" type="button" onClick={addItem}>Adicionar à lista</button>
            </div>
            {items.length > 0 && (
              <div className="pending-items">
                <p className="field-title">Serviços neste agendamento</p>
                {items.map((item, index) => {
                  const service = data.services.find((option) => option.id === item.service_id);
                  const employee = data.employees.find((option) => option.id === item.employee_id);
                  return (
                    <div className="pending-item" key={`${item.service_id}-${item.starts_at}-${index}`}>
                      <span><strong>{service?.name}</strong><small>{formatDate(item.starts_at)} · {employee?.name}</small></span>
                      <button type="button" className="text-button text-danger" aria-label={`Remover ${service?.name}`} onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}>Remover</button>
                    </div>
                  );
                })}
              </div>
            )}
            <label>Observações
              <textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-primary button-wide" disabled={busy}>{busy ? "Salvando..." : editingAppointmentId ? "Salvar alterações" : "Criar agendamento pendente"}</button>
          </form>
        </section>
      </div>
    </div>
  );
}

function AttendancePage({ data, token, onChanged }: { data: DataSet; token: string; onChanged: () => Promise<void> }) {
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<Record<number, string>>({});

  async function register(appointmentId: number) {
    setError("");
    try {
      await api.post("/attendances", { appointment_id: appointmentId }, token);
      await onChanged();
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  async function complete(attendanceId: number) {
    setError("");
    try {
      await api.patch(`/attendances/${attendanceId}/complete`, { notes: notes[attendanceId] ?? "" }, token);
      await onChanged();
    } catch (requestError) {
      setError(messageFrom(requestError));
    }
  }

  const eligible = data.appointments.filter(
    (appointment) =>
      appointment.status === "confirmed" &&
      !data.attendances.some((attendance) => attendance.appointment_id === appointment.id),
  );

  return (
    <div className="page-stack">
      {error && <p className="notice notice-error" role="alert">{error}</p>}
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">Execução dos serviços</p><h3>Agendamentos confirmados</h3></div></div>
        {eligible.length ? (
          <div className="appointment-list">
            {eligible.map((appointment) => (
              <div className="appointment-row" key={appointment.id}>
                <div className="row-main"><strong>{appointment.customer_name}</strong><span>{appointment.items.map((item) => item.service_name).join(" · ")}</span></div>
                <div className="row-meta"><span>{formatDate(appointment.scheduled_at)}</span><button className="button button-primary" onClick={() => void register(appointment.id)}>Registrar atendimento</button></div>
              </div>
            ))}
          </div>
        ) : <EmptyState title="Nenhum atendimento aguardando" detail="Confirme um agendamento para registrá-lo aqui." />}
      </section>
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">Registros</p><h3>Atendimentos</h3></div></div>
        {data.attendances.length ? (
          <div className="appointment-list">
            {data.attendances.map((attendance) => (
              <article className="appointment-card" key={attendance.id}>
                <div className="appointment-card-top">
                  <div><strong>{attendance.customer_name}</strong><span>{formatDate(attendance.performed_at)} · Agendamento #{attendance.appointment_id}</span></div>
                  <StatusBadge status={attendance.status} />
                </div>
                <div className="appointment-services">
                  {attendance.items.map((item) => <div className="service-line" key={item.id}><span>{item.service_name}</span><small>{item.employee_name}</small></div>)}
                </div>
                {attendance.status === "in_progress" ? (
                  <div className="form-stack compact-form">
                    <label>Observações do atendimento
                      <textarea rows={2} value={notes[attendance.id] ?? attendance.notes} onChange={(event) => setNotes((current) => ({ ...current, [attendance.id]: event.target.value }))} />
                    </label>
                    <button className="button button-primary" onClick={() => void complete(attendance.id)}>Concluir atendimento</button>
                  </div>
                ) : attendance.notes ? <p className="muted">{attendance.notes}</p> : null}
              </article>
            ))}
          </div>
        ) : <EmptyState title="Nenhum atendimento registrado" detail="Os atendimentos iniciados aparecerão aqui." />}
      </section>
    </div>
  );
}

function HistoryPage({ data }: { data: DataSet }) {
  const [customerId, setCustomerId] = useState("");
  const [year, setYear] = useState("");
  const years = Array.from(
    new Set(data.history.map((record) => new Date(record.performed_at).getFullYear())),
  ).sort((left, right) => right - left);
  const history = data.history.filter(
    (record) =>
      (!customerId || record.customer_id === Number(customerId)) &&
      (!year || new Date(record.performed_at).getFullYear() === Number(year)),
  );

  return (
    <section className="panel">
      <div className="panel-heading history-heading">
        <div><p className="eyebrow">Consulta posterior</p><h3>Histórico de atendimentos concluídos</h3></div>
        <div className="history-filters">
          <label className="history-filter">Ano
            <select value={year} onChange={(event) => setYear(event.target.value)}>
              <option value="">Todos os anos</option>
              {years.map((option) => <option value={option} key={option}>{option}</option>)}
            </select>
          </label>
          <label className="history-filter">Cliente
            <select value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
              <option value="">Todos os clientes</option>
              {data.customers.map((customer) => <option value={customer.id} key={customer.id}>{customer.name}</option>)}
            </select>
          </label>
        </div>
      </div>
      {history.length ? (
        <div className="appointment-list">
          {history.map((attendance) => (
            <article className="appointment-card" key={attendance.id}>
              <div className="appointment-card-top">
                <div><strong>{attendance.customer_name}</strong><span>{formatDate(attendance.performed_at)}</span></div>
                <StatusBadge status={attendance.status} />
              </div>
              <div className="appointment-services">
                {attendance.items.map((item) => (
                  <div className="service-line" key={item.id}>
                    <span>{item.service_name}</span><small>Profissional: {item.employee_name}</small>
                  </div>
                ))}
              </div>
              {attendance.notes && <p className="muted">{attendance.notes}</p>}
            </article>
          ))}
        </div>
      ) : <EmptyState title="Histórico vazio" detail="Atendimentos concluídos serão listados aqui." />}
    </section>
  );
}

export default function BeautyManager({ initialView = "dashboard" }: { initialView?: View }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [employee, setEmployee] = useState<EmployeeSession | null>(null);
  const [bootstrapRequired, setBootstrapRequired] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [view, setView] = useState<View>(initialView);
  const [data, setData] = useState<DataSet>(EMPTY_DATA);
  const [loadingData, setLoadingData] = useState(false);
  const [pageError, setPageError] = useState("");

  const loadData = useCallback(async (accessToken: string) => {
    setLoadingData(true);
    setPageError("");
    try {
      const [
        customers,
        employees,
        specialties,
        categories,
        services,
        appointments,
        attendances,
        history,
      ] = await Promise.all([
        api.get<Customer[]>("/customers", accessToken),
        api.get<Employee[]>("/employees", accessToken),
        api.get<Specialty[]>("/specialties", accessToken),
        api.get<Category[]>("/categories", accessToken),
        api.get<Service[]>("/services", accessToken),
        api.get<Appointment[]>("/appointments", accessToken),
        api.get<Attendance[]>("/attendances", accessToken),
        api.get<Attendance[]>("/history", accessToken),
      ]);
      setData({ customers, employees, specialties, categories, services, appointments, attendances, history });
    } catch (error) {
      setPageError(messageFrom(error));
      if (error instanceof ApiError && error.status === 401) {
        window.localStorage.removeItem("beautymanager.token");
        setToken(null);
        setEmployee(null);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initialize() {
      const storedToken = window.localStorage.getItem("beautymanager.token");
      if (storedToken) {
        try {
          const result = await api.get<{ employee: EmployeeSession }>("/auth/me", storedToken);
          if (active) {
            setToken(storedToken);
            setEmployee(result.employee);
          }
        } catch (error) {
          window.localStorage.removeItem("beautymanager.token");
          if (!(error instanceof ApiError) || error.status !== 401) {
            setPageError(messageFrom(error));
          }
        }
      }
      if (active && !window.localStorage.getItem("beautymanager.token")) {
        try {
          const status = await api.get<{ bootstrap_required: boolean }>("/auth/status");
          setBootstrapRequired(status.bootstrap_required);
        } catch (error) {
          setPageError(messageFrom(error));
        }
      }
      if (active) setCheckingSession(false);
    }
    void initialize();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!token) return;
    const timer = window.setTimeout(() => { void loadData(token); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadData, token]);

  function onAuthenticated(accessToken: string, signedInEmployee: EmployeeSession) {
    window.localStorage.setItem("beautymanager.token", accessToken);
    setToken(accessToken);
    setEmployee(signedInEmployee);
    setBootstrapRequired(false);
    setView("dashboard");
    router.replace("/");
  }

  function navigateTo(nextView: View) {
    setView(nextView);
    router.push(nextView === "dashboard" ? "/" : `/${nextView}`);
  }

  function signOut() {
    window.localStorage.removeItem("beautymanager.token");
    setToken(null);
    setEmployee(null);
    setData(EMPTY_DATA);
    router.replace("/");
  }

  if (checkingSession) {
    return <main className="loading-screen"><div className="brand-mark">B</div><span>Preparando seu espaço...</span></main>;
  }
  if (!token || !employee) {
    return (
      <>
        {pageError && <div className="connection-banner" role="alert">Não foi possível conectar à API: {pageError}</div>}
        <LoginPanel bootstrapRequired={bootstrapRequired} onAuthenticated={onAuthenticated} />
      </>
    );
  }

  const groups = Array.from(new Set(NAV_ITEMS.map((item) => item.group)));
  const activeView = NAV_ITEMS.find((item) => item.id === view);

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark">B</div>
          <div><strong>BeautyManager</strong><span>Gestão do salão</span></div>
        </div>
        <nav className="main-nav" aria-label="Navegação principal">
          {groups.map((group) => (
            <div className="nav-group" key={group}>
              <p>{group}</p>
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => (
                <button
                  key={item.id}
                  className={`nav-link ${view === item.id ? "nav-link-active" : ""}`}
                  onClick={() => { navigateTo(item.id); setPageError(""); }}
                  aria-current={view === item.id ? "page" : undefined}
                >
                  <span className={`nav-dot nav-dot-${item.id}`} />
                  {item.label}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="signed-in">
            <div className="avatar">{employee.name.slice(0, 1).toUpperCase()}</div>
            <div><strong>{employee.name}</strong><span>{employee.position}</span></div>
          </div>
          <button className="logout-button" onClick={signOut}>Sair da conta</button>
        </div>
      </aside>
      <section className="main-column">
        <header className="topbar">
          <div className="breadcrumbs"><span>BeautyManager</span><span>/</span><strong>{activeView?.label}</strong></div>
          <div className="topbar-right"><span className="live-indicator" /> Sistema conectado <span className="topbar-divider" /> {new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" })}</div>
        </header>
        <div className="page-content">
          <div className="page-title-row">
            <div><p className="eyebrow">{activeView?.group}</p><h1>{VIEW_TITLES[view]}</h1></div>
            {loadingData && <span className="loading-label">Atualizando...</span>}
          </div>
          {pageError && <p className="notice notice-error" role="alert">{pageError}</p>}
          {view === "dashboard" && <Dashboard data={data} employee={employee} onNavigate={navigateTo} />}
          {["customers", "employees", "specialties", "categories", "services"].includes(view) && (
            <CatalogPage
              view={view as Exclude<View, "dashboard" | "appointments" | "attendances" | "history">}
              data={data}
              token={token}
              onSaved={() => loadData(token)}
              onDeleted={() => loadData(token)}
            />
          )}
          {view === "appointments" && <AppointmentPage data={data} token={token} onChanged={() => loadData(token)} />}
          {view === "attendances" && <AttendancePage data={data} token={token} onChanged={() => loadData(token)} />}
          {view === "history" && <HistoryPage data={data} />}
        </div>
      </section>
    </main>
  );
}
