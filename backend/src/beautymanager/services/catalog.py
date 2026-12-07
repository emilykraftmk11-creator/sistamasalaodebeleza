from decimal import Decimal, InvalidOperation

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from beautymanager.extensions import db
from beautymanager.models import Category, Customer, Employee, Service, Specialty
from beautymanager.services.errors import DomainError


def _required_text(data: dict, key: str, label: str | None = None) -> str:
    value = data.get(key)
    if not isinstance(value, str) or not value.strip():
        raise DomainError(f"O campo {label or key} e obrigatorio.")
    return value.strip()


def _optional_text(data: dict, key: str) -> str:
    value = data.get(key, "")
    if value is None:
        return ""
    if not isinstance(value, str):
        raise DomainError(f"O campo {key} deve ser texto.")
    return value.strip()


def _specialties(data: dict) -> list[Specialty]:
    ids = data.get("specialty_ids", [])
    if not isinstance(ids, list) or any(not isinstance(item, int) for item in ids):
        raise DomainError("specialty_ids deve ser uma lista de identificadores.")
    specialties = list(db.session.scalars(select(Specialty).where(Specialty.id.in_(ids)))) if ids else []
    if len(specialties) != len(set(ids)):
        raise DomainError("Uma ou mais especialidades nao existem.")
    return specialties


def _email(data: dict, required: bool = False) -> str | None:
    value = data.get("email")
    if value is None or value == "":
        if required:
            raise DomainError("O e-mail e obrigatorio.")
        return None
    if not isinstance(value, str) or "@" not in value or len(value) > 254:
        raise DomainError("Informe um e-mail valido.")
    return value.strip().lower()


def _find(model: type, record_id: int):
    record = db.session.get(model, record_id)
    if record is None:
        raise DomainError("Registro nao encontrado.", 404)
    return record


def _commit() -> None:
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise DomainError("Ja existe um registro com esses dados exclusivos.", 409) from None


def serialize(record) -> dict:
    if isinstance(record, Customer):
        return {"id": record.id, "name": record.name, "phone": record.phone, "email": record.email}
    if isinstance(record, Employee):
        return {
            "id": record.id,
            "name": record.name,
            "phone": record.phone,
            "email": record.email,
            "position": record.position,
            "is_active": record.is_active,
            "specialties": [{"id": item.id, "name": item.name} for item in record.specialties],
            "specialty_ids": [item.id for item in record.specialties],
        }
    if isinstance(record, Specialty):
        return {"id": record.id, "name": record.name}
    if isinstance(record, Category):
        return {"id": record.id, "name": record.name, "description": record.description}
    if isinstance(record, Service):
        return {
            "id": record.id,
            "name": record.name,
            "description": record.description,
            "duration_minutes": record.duration_minutes,
            "price": str(record.price),
            "category_id": record.category_id,
            "category_name": record.category.name,
            "specialties": [{"id": item.id, "name": item.name} for item in record.specialties],
            "specialty_ids": [item.id for item in record.specialties],
        }
    raise TypeError(f"Tipo de registro nao suportado: {type(record).__name__}")


def list_records(resource: str) -> list[dict]:
    models = {
        "customers": Customer,
        "employees": Employee,
        "specialties": Specialty,
        "categories": Category,
        "services": Service,
    }
    model = models[resource]
    return [serialize(record) for record in db.session.scalars(select(model).order_by(model.id))]


def create_record(resource: str, data: dict) -> dict:
    if not isinstance(data, dict):
        raise DomainError("O corpo da requisicao deve ser um objeto JSON.")

    if resource == "customers":
        record = Customer(
            name=_required_text(data, "name", "nome"),
            phone=_required_text(data, "phone", "telefone"),
            email=_email(data),
        )
    elif resource == "employees":
        password = _required_text(data, "password", "senha")
        if len(password) < 8:
            raise DomainError("A senha deve conter pelo menos 8 caracteres.")
        record = Employee(
            name=_required_text(data, "name", "nome"),
            phone=_optional_text(data, "phone"),
            email=_email(data, required=True),
            position=_required_text(data, "position", "cargo"),
            is_active=data.get("is_active", True),
            specialties=_specialties(data),
        )
        if not isinstance(record.is_active, bool):
            raise DomainError("is_active deve ser booleano.")
        record.set_password(password)
    elif resource == "specialties":
        record = Specialty(name=_required_text(data, "name", "nome"))
    elif resource == "categories":
        record = Category(
            name=_required_text(data, "name", "nome"),
            description=_optional_text(data, "description"),
        )
    elif resource == "services":
        try:
            duration = int(data.get("duration_minutes"))
            price = Decimal(str(data.get("price")))
        except (TypeError, ValueError, InvalidOperation):
            raise DomainError("Duracao e preco devem ser valores numericos.") from None
        if duration <= 0 or not price.is_finite() or price < 0:
            raise DomainError("A duracao deve ser positiva e o preco nao pode ser negativo.")
        category = _find(Category, data.get("category_id"))
        record = Service(
            name=_required_text(data, "name", "nome"),
            description=_optional_text(data, "description"),
            duration_minutes=duration,
            price=price,
            category=category,
            specialties=_specialties(data),
        )
    else:
        raise DomainError("Recurso desconhecido.", 404)

    db.session.add(record)
    _commit()
    return serialize(record)


def update_record(resource: str, record_id: int, data: dict) -> dict:
    if not isinstance(data, dict):
        raise DomainError("O corpo da requisicao deve ser um objeto JSON.")
    models = {
        "customers": Customer,
        "employees": Employee,
        "specialties": Specialty,
        "categories": Category,
        "services": Service,
    }
    model = models.get(resource)
    if model is None:
        raise DomainError("Recurso desconhecido.", 404)
    record = _find(model, record_id)

    if resource == "customers":
        record.name = _required_text(data, "name", "nome")
        record.phone = _required_text(data, "phone", "telefone")
        record.email = _email(data)
    elif resource == "employees":
        record.name = _required_text(data, "name", "nome")
        record.phone = _optional_text(data, "phone")
        record.email = _email(data, required=True)
        record.position = _required_text(data, "position", "cargo")
        if "is_active" in data:
            if not isinstance(data["is_active"], bool):
                raise DomainError("is_active deve ser booleano.")
            record.is_active = data["is_active"]
        if "specialty_ids" in data:
            record.specialties = _specialties(data)
        if data.get("password"):
            if not isinstance(data["password"], str) or len(data["password"]) < 8:
                raise DomainError("A senha deve conter pelo menos 8 caracteres.")
            record.set_password(data["password"])
    elif resource == "specialties":
        record.name = _required_text(data, "name", "nome")
    elif resource == "categories":
        record.name = _required_text(data, "name", "nome")
        record.description = _optional_text(data, "description")
    elif resource == "services":
        try:
            duration = int(data.get("duration_minutes"))
            price = Decimal(str(data.get("price")))
        except (TypeError, ValueError, InvalidOperation):
            raise DomainError("Duracao e preco devem ser valores numericos.") from None
        if duration <= 0 or not price.is_finite() or price < 0:
            raise DomainError("A duracao deve ser positiva e o preco nao pode ser negativo.")
        record.name = _required_text(data, "name", "nome")
        record.description = _optional_text(data, "description")
        record.duration_minutes = duration
        record.price = price
        record.category = _find(Category, data.get("category_id"))
        record.specialties = _specialties(data)

    _commit()
    return serialize(record)


def delete_record(resource: str, record_id: int) -> None:
    models = {
        "customers": Customer,
        "employees": Employee,
        "specialties": Specialty,
        "categories": Category,
        "services": Service,
    }
    model = models.get(resource)
    if model is None:
        raise DomainError("Recurso desconhecido.", 404)
    record = _find(model, record_id)

    referenced = (
        (isinstance(record, Customer) and bool(record.appointments))
        or (isinstance(record, Employee) and bool(record.appointment_items))
        or (
            isinstance(record, Specialty)
            and bool(record.employees or record.services)
        )
        or (isinstance(record, Category) and bool(record.services))
        or (isinstance(record, Service) and bool(record.appointment_items))
    )
    if referenced:
        raise DomainError(
            "Este registro esta associado a dados existentes e nao pode ser removido.", 409
        )
    db.session.delete(record)
    _commit()
