from flask import jsonify, request
from flask_jwt_extended import jwt_required
from flask_smorest import Blueprint, abort

from beautymanager.services import appointments
from beautymanager.services.errors import DomainError

blp = Blueprint("appointments", __name__, url_prefix="/api/v1", description="Agendamentos e atendimentos")


def _handle_domain_error(error: DomainError):
    abort(error.status_code, message=error.message)


@blp.get("/appointments")
@jwt_required()
def list_appointments():
    return jsonify(appointments.list_appointments())


@blp.post("/appointments")
@jwt_required()
def create_appointment():
    try:
        record = appointments.create_appointment(request.get_json())
    except DomainError as error:
        _handle_domain_error(error)
    return jsonify(record), 201


@blp.patch("/appointments/<int:appointment_id>")
@jwt_required()
def update_appointment(appointment_id: int):
    try:
        record = appointments.update_appointment(appointment_id, request.get_json())
    except DomainError as error:
        _handle_domain_error(error)
    return jsonify(record)


@blp.post("/appointments/<int:appointment_id>/confirm")
@jwt_required()
def confirm_appointment(appointment_id: int):
    try:
        record = appointments.change_appointment_status(appointment_id, "confirmed")
    except DomainError as error:
        _handle_domain_error(error)
    return jsonify(record)


@blp.post("/appointments/<int:appointment_id>/cancel")
@jwt_required()
def cancel_appointment(appointment_id: int):
    try:
        record = appointments.change_appointment_status(appointment_id, "cancelled")
    except DomainError as error:
        _handle_domain_error(error)
    return jsonify(record)


@blp.get("/availability")
@jwt_required()
def get_availability():
    try:
        employees = appointments.get_availability(
            request.args.get("service_id"), request.args.get("starts_at")
        )
    except DomainError as error:
        _handle_domain_error(error)
    return jsonify(employees)


@blp.get("/attendances")
@jwt_required()
def list_attendances():
    return jsonify(appointments.list_attendances())


@blp.post("/attendances")
@jwt_required()
def create_attendance():
    try:
        record = appointments.create_attendance(request.get_json())
    except DomainError as error:
        _handle_domain_error(error)
    return jsonify(record), 201


@blp.patch("/attendances/<int:attendance_id>/complete")
@jwt_required()
def complete_attendance(attendance_id: int):
    try:
        record = appointments.complete_attendance(attendance_id, request.get_json())
    except DomainError as error:
        _handle_domain_error(error)
    return jsonify(record)


@blp.get("/history")
@jwt_required()
def get_history():
    try:
        records = appointments.list_history(
            request.args.get("customer_id"), request.args.get("year")
        )
    except DomainError as error:
        _handle_domain_error(error)
    return jsonify(records)
