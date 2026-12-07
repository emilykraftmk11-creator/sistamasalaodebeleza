from flask import jsonify, request
from flask_jwt_extended import create_access_token, current_user, jwt_required
from flask_smorest import Blueprint, abort
from sqlalchemy import func, select

from beautymanager.extensions import db, jwt
from beautymanager.models import Employee

blp = Blueprint("auth", __name__, url_prefix="/api/v1/auth", description="Autenticacao")


@jwt.user_lookup_loader
def load_employee(_jwt_header: dict, jwt_data: dict) -> Employee | None:
    try:
        employee_id = int(jwt_data["sub"])
    except (KeyError, TypeError, ValueError):
        return None
    employee = db.session.get(Employee, employee_id)
    if employee is None or not employee.is_active:
        return None
    return employee


def _employee_payload(employee: Employee) -> dict:
    return {
        "id": employee.id,
        "name": employee.name,
        "email": employee.email,
        "position": employee.position,
    }


@blp.get("/status")
def status():
    employee_count = db.session.scalar(select(func.count(Employee.id))) or 0
    return jsonify({"bootstrap_required": employee_count == 0})


@blp.post("/bootstrap")
def bootstrap():
    if db.session.scalar(select(func.count(Employee.id))):
        abort(409, message="A conta inicial ja foi criada.")
    data = request.get_json()
    if not isinstance(data, dict):
        abort(400, message="O corpo da requisicao deve ser um objeto JSON.")
    name = data.get("name")
    email = data.get("email")
    position = data.get("position")
    password = data.get("password")
    phone = data.get("phone", "")
    if not all(isinstance(value, str) and value.strip() for value in (name, email, position, password)):
        abort(400, message="Nome, e-mail, cargo e senha sao obrigatorios.")
    if "@" not in email or len(email) > 254:
        abort(400, message="Informe um e-mail valido.")
    if len(password) < 8:
        abort(400, message="A senha deve conter pelo menos 8 caracteres.")
    if not isinstance(phone, str):
        abort(400, message="O telefone deve ser texto.")

    employee = Employee(
        name=name.strip(),
        email=email.strip().lower(),
        position=position.strip(),
        phone=phone.strip(),
        is_active=True,
    )
    employee.set_password(password)
    db.session.add(employee)
    db.session.commit()
    return jsonify(
        {"access_token": create_access_token(identity=str(employee.id)), "employee": _employee_payload(employee)}
    ), 201


@blp.post("/login")
def login():
    data = request.get_json()
    if not isinstance(data, dict):
        abort(400, message="O corpo da requisicao deve ser um objeto JSON.")
    email = data.get("email")
    password = data.get("password")
    if not isinstance(email, str) or not isinstance(password, str):
        abort(400, message="E-mail e senha sao obrigatorios.")
    employee = db.session.scalar(select(Employee).where(Employee.email == email.strip().lower()))
    if employee is None or not employee.is_active or not employee.check_password(password):
        abort(401, message="E-mail ou senha incorretos.")
    return jsonify(
        {"access_token": create_access_token(identity=str(employee.id)), "employee": _employee_payload(employee)}
    )


@blp.get("/me")
@jwt_required()
def me():
    return jsonify({"employee": _employee_payload(current_user)})
