from datetime import UTC, datetime
from decimal import Decimal

from werkzeug.security import check_password_hash, generate_password_hash

from beautymanager.extensions import db

employee_specialties = db.Table(
    "employee_specialties",
    db.Column("employee_id", db.Integer, db.ForeignKey("employees.id"), primary_key=True),
    db.Column("specialty_id", db.Integer, db.ForeignKey("specialties.id"), primary_key=True),
)

service_specialties = db.Table(
    "service_specialties",
    db.Column("service_id", db.Integer, db.ForeignKey("services.id"), primary_key=True),
    db.Column("specialty_id", db.Integer, db.ForeignKey("specialties.id"), primary_key=True),
)


class Customer(db.Model):
    __tablename__ = "customers"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(160), nullable=False)
    phone = db.Column(db.String(40), nullable=False)
    email = db.Column(db.String(254), unique=True)
    appointments = db.relationship("Appointment", back_populates="customer")


class Employee(db.Model):
    __tablename__ = "employees"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(160), nullable=False)
    phone = db.Column(db.String(40), nullable=False, default="")
    email = db.Column(db.String(254), nullable=False, unique=True, index=True)
    position = db.Column(db.String(120), nullable=False)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    password_hash = db.Column(db.String(256), nullable=False)
    specialties = db.relationship(
        "Specialty", secondary=employee_specialties, back_populates="employees"
    )
    appointment_items = db.relationship("AppointmentItem", back_populates="employee")

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)


class Specialty(db.Model):
    __tablename__ = "specialties"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, unique=True)
    employees = db.relationship(
        "Employee", secondary=employee_specialties, back_populates="specialties"
    )
    services = db.relationship("Service", secondary=service_specialties, back_populates="specialties")


class Category(db.Model):
    __tablename__ = "categories"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False, unique=True)
    description = db.Column(db.Text, nullable=False, default="")
    services = db.relationship("Service", back_populates="category")


class Service(db.Model):
    __tablename__ = "services"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(160), nullable=False)
    description = db.Column(db.Text, nullable=False, default="")
    duration_minutes = db.Column(db.Integer, nullable=False)
    price = db.Column(db.Numeric(10, 2), nullable=False)
    category_id = db.Column(db.Integer, db.ForeignKey("categories.id"), nullable=False)
    category = db.relationship("Category", back_populates="services")
    specialties = db.relationship(
        "Specialty", secondary=service_specialties, back_populates="services"
    )
    appointment_items = db.relationship("AppointmentItem", back_populates="service")


class Appointment(db.Model):
    __tablename__ = "appointments"

    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(db.Integer, db.ForeignKey("customers.id"), nullable=False)
    scheduled_at = db.Column(db.DateTime, nullable=False, index=True)
    status = db.Column(db.String(20), nullable=False, default="pending")
    notes = db.Column(db.Text, nullable=False, default="")
    customer = db.relationship("Customer", back_populates="appointments")
    items = db.relationship(
        "AppointmentItem", back_populates="appointment", cascade="all, delete-orphan"
    )
    attendance = db.relationship(
        "Attendance", back_populates="appointment", uselist=False, cascade="all, delete-orphan"
    )


class AppointmentItem(db.Model):
    __tablename__ = "appointment_items"

    id = db.Column(db.Integer, primary_key=True)
    appointment_id = db.Column(
        db.Integer, db.ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False
    )
    service_id = db.Column(db.Integer, db.ForeignKey("services.id"), nullable=False)
    employee_id = db.Column(db.Integer, db.ForeignKey("employees.id"), nullable=False)
    starts_at = db.Column(db.DateTime, nullable=False, index=True)
    ends_at = db.Column(db.DateTime, nullable=False)
    status = db.Column(db.String(20), nullable=False, default="scheduled")
    appointment = db.relationship("Appointment", back_populates="items")
    service = db.relationship("Service", back_populates="appointment_items")
    employee = db.relationship("Employee", back_populates="appointment_items")


class Attendance(db.Model):
    __tablename__ = "attendances"

    id = db.Column(db.Integer, primary_key=True)
    appointment_id = db.Column(
        db.Integer, db.ForeignKey("appointments.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    performed_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(UTC).replace(tzinfo=None))
    status = db.Column(db.String(20), nullable=False, default="in_progress")
    notes = db.Column(db.Text, nullable=False, default="")
    appointment = db.relationship("Appointment", back_populates="attendance")
