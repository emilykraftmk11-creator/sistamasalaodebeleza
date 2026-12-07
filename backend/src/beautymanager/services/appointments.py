from datetime import datetime, timedelta

from sqlalchemy import extract, select

from beautymanager.extensions import db
from beautymanager.models import (
    Appointment,
    AppointmentItem,
    Attendance,
    Customer,
    Employee,
    Service,
)
from beautymanager.services.errors import DomainError

APPOINTMENT_STATES = {"pending", "confirmed", "cancelled"}
ITEM_STATES = {"scheduled", "in_progress", "completed", "cancelled"}
ATTENDANCE_STATES = {"in_progress", "completed"}


def parse_datetime(value: object, field: str) -> datetime:
    if not isinstance(value, str):
        raise DomainError(f"{field} deve ser uma data e hora ISO.")
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        raise DomainError(f"{field} deve ser uma data e hora ISO.") from None
    if parsed.tzinfo is not None:
        raise DomainError(f"{field} deve usar o horario local sem fuso horario.")
    return parsed


def _record(model: type, record_id: object):
    if isinstance(record_id, str) and record_id.isdecimal():
        record_id = int(record_id)
    if not isinstance(record_id, int) or isinstance(record_id, bool):
        raise DomainError("Identificador invalido.")
    record = db.session.get(model, record_id)
    if record is None:
        raise DomainError("Registro nao encontrado.", 404)
    return record


def _employee_can_perform(employee: Employee, service: Service) -> None:
    if not employee.is_active:
        raise DomainError("Funcionarios inativos nao podem receber novos agendamentos.", 409)
    required = {specialty.id for specialty in service.specialties}
    available = {specialty.id for specialty in employee.specialties}
    if not required.issubset(available):
        raise DomainError(
            "O funcionario nao possui todas as especialidades necessarias para este servico.",
            409,
        )


def _has_conflict(
    employee_id: int, starts_at: datetime, ends_at: datetime, exclude_appointment_id: int | None = None
) -> bool:
    statement = (
        select(AppointmentItem.id)
        .join(Appointment)
        .where(
            AppointmentItem.employee_id == employee_id,
            Appointment.status != "cancelled",
            AppointmentItem.status != "cancelled",
            AppointmentItem.starts_at < ends_at,
            AppointmentItem.ends_at > starts_at,
        )
    )
    if exclude_appointment_id is not None:
        statement = statement.where(Appointment.id != exclude_appointment_id)
    return db.session.scalar(statement.limit(1)) is not None


def _validate_item(
    service: Service,
    employee: Employee,
    starts_at: datetime,
    exclude_appointment_id: int | None = None,
) -> datetime:
    _employee_can_perform(employee, service)
    ends_at = starts_at + timedelta(minutes=service.duration_minutes)
    if _has_conflict(employee.id, starts_at, ends_at, exclude_appointment_id):
        raise DomainError(
            f"{employee.name} ja possui um agendamento em conflito nesse horario.", 409
        )
    return ends_at


def serialize_appointment(appointment: Appointment) -> dict:
    return {
        "id": appointment.id,
        "customer_id": appointment.customer_id,
        "customer_name": appointment.customer.name,
        "scheduled_at": appointment.scheduled_at.isoformat(),
        "status": appointment.status,
        "notes": appointment.notes,
        "items": [
            {
                "id": item.id,
                "service_id": item.service_id,
                "service_name": item.service.name,
                "duration_minutes": item.service.duration_minutes,
                "employee_id": item.employee_id,
                "employee_name": item.employee.name,
                "starts_at": item.starts_at.isoformat(),
                "ends_at": item.ends_at.isoformat(),
                "status": item.status,
            }
            for item in appointment.items
        ],
    }


def serialize_attendance(attendance: Attendance) -> dict:
    appointment = attendance.appointment
    return {
        "id": attendance.id,
        "appointment_id": appointment.id,
        "customer_id": appointment.customer_id,
        "customer_name": appointment.customer.name,
        "performed_at": attendance.performed_at.isoformat(),
        "status": attendance.status,
        "notes": attendance.notes,
        "items": serialize_appointment(appointment)["items"],
    }


def list_appointments() -> list[dict]:
    records = db.session.scalars(
        select(Appointment).order_by(Appointment.scheduled_at.desc(), Appointment.id.desc())
    )
    return [serialize_appointment(record) for record in records]


def create_appointment(data: dict) -> dict:
    if not isinstance(data, dict):
        raise DomainError("O corpo da requisicao deve ser um objeto JSON.")
    customer = _record(Customer, data.get("customer_id"))
    raw_items = data.get("items")
    if not isinstance(raw_items, list) or not raw_items:
        raise DomainError("Um agendamento deve conter pelo menos um servico.")

    prepared = _prepare_items(raw_items)
    notes = data.get("notes", "")
    if not isinstance(notes, str):
        raise DomainError("As observacoes devem ser texto.")

    appointment = Appointment(
        customer=customer,
        scheduled_at=min(item[2] for item in prepared),
        status="pending",
        notes=notes.strip(),
    )
    for service, employee, starts_at, ends_at in prepared:
        appointment.items.append(
            AppointmentItem(
                service=service,
                employee=employee,
                starts_at=starts_at,
                ends_at=ends_at,
                status="scheduled",
            )
        )
    db.session.add(appointment)
    db.session.commit()
    return serialize_appointment(appointment)


def _prepare_items(
    raw_items: object, exclude_appointment_id: int | None = None
) -> list[tuple[Service, Employee, datetime, datetime]]:
    if not isinstance(raw_items, list) or not raw_items:
        raise DomainError("Um agendamento deve conter pelo menos um servico.")
    prepared = []
    for raw_item in raw_items:
        if not isinstance(raw_item, dict):
            raise DomainError("Cada item do agendamento deve ser um objeto.")
        service = _record(Service, raw_item.get("service_id"))
        employee = _record(Employee, raw_item.get("employee_id"))
        starts_at = parse_datetime(raw_item.get("starts_at"), "starts_at")
        ends_at = _validate_item(
            service, employee, starts_at, exclude_appointment_id
        )
        prepared.append((service, employee, starts_at, ends_at))

    for index, (_service, employee, starts_at, ends_at) in enumerate(prepared):
        for _other_service, other_employee, other_start, other_end in prepared[index + 1 :]:
            if (
                employee.id == other_employee.id
                and starts_at < other_end
                and ends_at > other_start
            ):
                raise DomainError(
                    "Os itens do agendamento possuem horarios conflitantes para o mesmo funcionario.",
                    409,
                )
    appointment_date = prepared[0][2].date()
    if any(item[2].date() != appointment_date for item in prepared):
        raise DomainError("Todos os servicos de um agendamento devem ocorrer na mesma data.")
    return prepared


def update_appointment(appointment_id: int, data: dict) -> dict:
    if not isinstance(data, dict):
        raise DomainError("O corpo da requisicao deve ser um objeto JSON.")
    appointment = _record(Appointment, appointment_id)
    if appointment.status == "cancelled":
        raise DomainError("Um agendamento cancelado nao pode ser alterado.", 409)
    if appointment.attendance is not None:
        raise DomainError("Um agendamento com atendimento iniciado nao pode ser alterado.", 409)
    customer = _record(Customer, data.get("customer_id", appointment.customer_id))
    prepared = _prepare_items(data.get("items"), appointment.id)
    notes = data.get("notes", appointment.notes)
    if not isinstance(notes, str):
        raise DomainError("As observacoes devem ser texto.")

    appointment.customer = customer
    appointment.scheduled_at = min(item[2] for item in prepared)
    appointment.notes = notes.strip()
    appointment.items.clear()
    for service, employee, starts_at, ends_at in prepared:
        appointment.items.append(
            AppointmentItem(
                service=service,
                employee=employee,
                starts_at=starts_at,
                ends_at=ends_at,
                status="scheduled",
            )
        )
    db.session.commit()
    return serialize_appointment(appointment)


def change_appointment_status(appointment_id: int, status: str) -> dict:
    appointment = _record(Appointment, appointment_id)
    if status not in APPOINTMENT_STATES:
        raise DomainError("Situacao de agendamento invalida.")
    if appointment.status == "cancelled" and status != "cancelled":
        raise DomainError("Um agendamento cancelado nao pode ser reativado.", 409)
    if status == "confirmed":
        if not appointment.items:
            raise DomainError("Um agendamento deve conter pelo menos um servico.")
        for item in appointment.items:
            _validate_item(item.service, item.employee, item.starts_at, appointment.id)
        appointment.status = "confirmed"
    elif status == "cancelled":
        if appointment.attendance is not None:
            raise DomainError("Um agendamento com atendimento iniciado nao pode ser cancelado.", 409)
        appointment.status = "cancelled"
        for item in appointment.items:
            item.status = "cancelled"
    db.session.commit()
    return serialize_appointment(appointment)


def get_availability(service_id: object, starts_at_value: object) -> list[dict]:
    service = _record(Service, service_id)
    starts_at = parse_datetime(starts_at_value, "starts_at")
    ends_at = starts_at + timedelta(minutes=service.duration_minutes)
    available = []
    required = {specialty.id for specialty in service.specialties}
    for employee in db.session.scalars(
        select(Employee).where(Employee.is_active.is_(True)).order_by(Employee.name)
    ):
        if not required.issubset({specialty.id for specialty in employee.specialties}):
            continue
        if not _has_conflict(employee.id, starts_at, ends_at):
            available.append({"id": employee.id, "name": employee.name})
    return available


def list_attendances() -> list[dict]:
    records = db.session.scalars(
        select(Attendance).order_by(Attendance.performed_at.desc(), Attendance.id.desc())
    )
    return [serialize_attendance(record) for record in records]


def create_attendance(data: dict) -> dict:
    if not isinstance(data, dict):
        raise DomainError("O corpo da requisicao deve ser um objeto JSON.")
    appointment = _record(Appointment, data.get("appointment_id"))
    if appointment.status != "confirmed":
        raise DomainError("Somente agendamentos confirmados podem receber atendimento.", 409)
    if appointment.attendance is not None:
        raise DomainError("Este agendamento ja possui um atendimento.", 409)
    if not appointment.items:
        raise DomainError("Um atendimento deve estar relacionado a um agendamento com servicos.")
    notes = data.get("notes", "")
    if not isinstance(notes, str):
        raise DomainError("As observacoes devem ser texto.")
    attendance = Attendance(
        appointment=appointment,
        status="in_progress",
        notes=notes.strip(),
    )
    for item in appointment.items:
        item.status = "in_progress"
    db.session.add(attendance)
    db.session.commit()
    return serialize_attendance(attendance)


def complete_attendance(attendance_id: int, data: dict) -> dict:
    attendance = _record(Attendance, attendance_id)
    if attendance.status == "completed":
        raise DomainError("Este atendimento ja foi concluido.", 409)
    if not isinstance(data, dict):
        raise DomainError("O corpo da requisicao deve ser um objeto JSON.")
    if "notes" in data:
        if not isinstance(data["notes"], str):
            raise DomainError("As observacoes devem ser texto.")
        attendance.notes = data["notes"].strip()
    attendance.status = "completed"
    for item in attendance.appointment.items:
        item.status = "completed"
    db.session.commit()
    return serialize_attendance(attendance)


def list_history(customer_id: object = None, year: object = None) -> list[dict]:
    statement = (
        select(Attendance)
        .join(Appointment)
        .where(Attendance.status == "completed")
        .order_by(Attendance.performed_at.desc(), Attendance.id.desc())
    )
    if customer_id is not None:
        try:
            parsed_id = int(customer_id)
        except (TypeError, ValueError):
            raise DomainError("customer_id deve ser um identificador numerico.") from None
        statement = statement.where(Appointment.customer_id == parsed_id)
    if year is not None:
        try:
            parsed_year = int(year)
        except (TypeError, ValueError):
            raise DomainError("year deve ser um ano numerico.") from None
        if not 1900 <= parsed_year <= 9999:
            raise DomainError("year deve estar entre 1900 e 9999.")
        statement = statement.where(extract("year", Attendance.performed_at) == parsed_year)
    return [serialize_attendance(record) for record in db.session.scalars(statement)]
