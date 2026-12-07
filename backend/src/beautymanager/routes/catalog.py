from flask import jsonify, request
from flask.views import MethodView
from flask_jwt_extended import jwt_required
from flask_smorest import Blueprint, abort

from beautymanager.services import catalog
from beautymanager.services.errors import DomainError

blp = Blueprint("catalog", __name__, url_prefix="/api/v1", description="Cadastros")
RESOURCES = {"customers", "employees", "specialties", "categories", "services"}


def _handle_domain_error(error: DomainError):
    abort(error.status_code, message=error.message)


@blp.route("/<string:resource>")
class CatalogCollection(MethodView):
    @jwt_required()
    def get(self, resource: str):
        if resource not in RESOURCES:
            abort(404, message="Recurso nao encontrado.")
        return jsonify(catalog.list_records(resource))

    @jwt_required()
    def post(self, resource: str):
        if resource not in RESOURCES:
            abort(404, message="Recurso nao encontrado.")
        try:
            record = catalog.create_record(resource, request.get_json())
        except DomainError as error:
            _handle_domain_error(error)
        return jsonify(record), 201


@blp.route("/<string:resource>/<int:record_id>")
class CatalogRecord(MethodView):
    @jwt_required()
    def patch(self, resource: str, record_id: int):
        if resource not in RESOURCES:
            abort(404, message="Recurso nao encontrado.")
        try:
            record = catalog.update_record(resource, record_id, request.get_json())
        except DomainError as error:
            _handle_domain_error(error)
        return jsonify(record)

    @jwt_required()
    def delete(self, resource: str, record_id: int):
        if resource not in RESOURCES:
            abort(404, message="Recurso nao encontrado.")
        try:
            catalog.delete_record(resource, record_id)
        except DomainError as error:
            _handle_domain_error(error)
        return "", 204
