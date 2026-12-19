"""
Content and topic definitions for Flask Complete Architecture & Syntax Guide
Each topic contains structured metadata, concise concept summary, syntax table, code snippet, and callout box.
"""

def get_topics():
    return [
        # ----------------------------------------------------------------------
        # PART I: CORE ARCHITECTURE & FUNDAMENTALS
        # ----------------------------------------------------------------------
        {
            "id": 1,
            "part": 1,
            "title": "Flask Architecture, Philosophy & WSGI",
            "badge": "Core Architecture",
            "badge_color": "badge-blue",
            "diagram": "ecosystem",
            "concepts": [
                "<b>Micro-Framework Philosophy:</b> Flask provides routing, request handling, and templating while leaving database, auth, and validation choices to specialized extensions.",
                "<b>WSGI Foundation:</b> Implements PEP 3333 standard. The web server forwards requests to the WSGI callable <code>app(environ, start_response)</code>.",
                "<b>Core Ecosystem:</b> Built on top of <b>Werkzeug</b> (HTTP parsing & routing), <b>Jinja2</b> (template rendering), <b>Click</b> (CLI interface), and <b>ItsDangerous</b> (cryptographic token signing)."
            ],
            "syntax_rows": [
                ("Flask(import_name)", "Initializes the root WSGI application callable"),
                ("app.run(host, port, debug)", "Launches local development server (dev only)"),
                ("static_folder / template_folder", "Customizes asset directories (defaults: static, templates)")
            ],
            "filename": "app.py",
            "code_lang": "python",
            "code": """from flask import Flask

# Initialize application instance with import name
app = Flask(__name__, static_folder='static', template_folder='templates')

@app.route('/')
def index() -> str:
    # Minimal WSGI view returning text/html
    return "<h1>Flask 3.x System Operational</h1>"

if __name__ == '__main__':
    # Local development server; NEVER use in production
    app.run(host='127.0.0.1', port=5000, debug=True)
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Micro vs Monolithic",
            "callout_text": "Flask's micro design means zero bloat. You only import and initialize the exact extensions your application requires, resulting in lightning-fast startup and minimal memory footprint."
        },
        {
            "id": 2,
            "part": 1,
            "title": "Environment Setup, CLI & Execution",
            "badge": "Configuration",
            "badge_color": "badge-cyan",
            "diagram": None,
            "concepts": [
                "<b>Virtual Environments:</b> Always isolate dependencies using <code>python -m venv .venv</code> to prevent package collisions across projects.",
                "<b>Flask CLI Engine:</b> Powered by Click. Automatically discovers applications named <code>app.py</code> or <code>wsgi.py</code> without manual configuration.",
                "<b>Environment Flags:</b> Use <code>.env</code> and <code>.flaskenv</code> (via <code>python-dotenv</code>) to declare runtime parameters like debug mode and port."
            ],
            "syntax_rows": [
                ("flask run --debug", "Starts development server with hot reloader & interactive debugger"),
                ("flask --app &lt;name&gt; run", "Specifies explicit entry module or application factory"),
                ("flask routes", "Lists all registered URL rules, endpoints, and allowed HTTP methods"),
                ("flask shell", "Opens interactive Python REPL with active Application Context")
            ],
            "filename": "terminal & .flaskenv",
            "code_lang": "bash",
            "code": """# 1. Create and activate virtual environment
python3 -m venv .venv && source .venv/bin/activate

# 2. Install Flask and Dotenv support
pip install flask python-dotenv

# 3. Create .flaskenv for automatic environment configuration
cat << 'EOF' > .flaskenv
FLASK_APP=app:create_app
FLASK_DEBUG=1
FLASK_RUN_PORT=5000
EOF

# 4. Launch development server with debug reload enabled
flask run
""",
            "callout_type": "callout-gotcha",
            "callout_title": "Security Gotcha: Interactive Debugger in Production",
            "callout_text": "NEVER run with <code>debug=True</code> or <code>FLASK_DEBUG=1</code> on public networks. The Werkzeug interactive debugger allows arbitrary remote code execution directly through the browser console PIN."
        },
        {
            "id": 3,
            "part": 1,
            "title": "Dual Context Stack: AppContext vs RequestContext",
            "badge": "Internal Engine",
            "badge_color": "badge-purple",
            "diagram": "contexts",
            "concepts": [
                "<b>Context Proxies:</b> Flask uses thread-local (or coroutine-local) proxies so multiple concurrent requests can safely reference global variables.",
                "<b>Application Context (AppContext):</b> Exposes application-level state: <code>current_app</code> (active app instance) and <code>g</code> (temporary per-request scratchpad).",
                "<b>Request Context (RequestContext):</b> Tracks inbound HTTP connection: <code>request</code> (headers, payload, query args) and <code>session</code> (cryptographic user cookie)."
            ],
            "syntax_rows": [
                ("current_app", "Proxy to the active Flask application instance and its config"),
                ("g", "Namespace object for stashing data during a single request (e.g., db connection)"),
                ("with app.app_context():", "Manually pushes AppContext for scripts, migrations, or shell testing"),
                ("with app.test_request_context():", "Pushes RequestContext for unit testing isolated view functions")
            ],
            "filename": "context_demo.py",
            "code_lang": "python",
            "code": """from flask import Flask, current_app, g, request
import time

app = Flask(__name__)
app.config['DATABASE_URI'] = 'sqlite:///demo.db'

@app.before_request
def start_timer():
    # Stash request-scoped metrics in 'g' scratchpad
    g.start_time = time.time()

@app.route('/info')
def get_info():
    # Access app configuration via current_app proxy
    db_uri = current_app.config['DATABASE_URI']
    elapsed = round((time.time() - g.start_time) * 1000, 2)
    return {"client_ip": request.remote_addr, "db": db_uri, "duration_ms": elapsed}

# Manual context pushing for standalone scripts / CLI tasks
with app.app_context():
    print("Direct config access:", current_app.name)
""",
            "callout_type": "callout-info",
            "callout_title": "Key Insight: The 'g' Object vs Session",
            "callout_text": "The <code>g</code> object is reset on every single HTTP request; use it for database handles, request timers, and authenticated user instances. For data that must survive between multiple user requests, use <code>session</code>."
        },
        {
            "id": 4,
            "part": 1,
            "title": "Routing, Dynamic URLs & Custom Converters",
            "badge": "Routing Engine",
            "badge_color": "badge-emerald",
            "diagram": None,
            "concepts": [
                "<b>URL Rules:</b> Defined via the <code>@app.route()</code> decorator. Routes map incoming URL paths to python view handler functions.",
                "<b>Built-in Converters:</b> <code>&lt;string&gt;</code> (default, no slashes), <code>&lt;int&gt;</code>, <code>&lt;float&gt;</code>, <code>&lt;path&gt;</code> (accepts slashes), and <code>&lt;uuid&gt;</code>.",
                "<b>Reverse URL Resolution:</b> Always generate URLs using <code>url_for('endpoint_name')</code> rather than hardcoding paths. This prevents broken links during refactoring."
            ],
            "syntax_rows": [
                ("@app.route('/path', methods=['GET', 'POST'])", "Binds endpoint to specific HTTP verbs"),
                ("<converter:variable_name>", "Extracts typed path parameters passed directly into view arguments"),
                ("url_for(endpoint, **values, _external=False)", "Constructs absolute or relative URL for a named view"),
                ("redirect(location, code=302)", "Issues HTTP redirect response to a new path or external URL"),
                ("abort(status_code, description=None)", "Halts request immediately and raises an HTTPException")
            ],
            "filename": "routes.py",
            "code_lang": "python",
            "code": """from flask import Flask, url_for, redirect, abort
from werkzeug.routing import BaseConverter
import uuid

app = Flask(__name__)

# Custom URL Converter: Matches regex regex pattern (e.g. ISO-2 country code)
class CountryCodeConverter(BaseConverter):
    regex = r'[A-Z]{2}'

app.url_map.converters['country'] = CountryCodeConverter

@app.route('/store/<country:code>/products/<int:prod_id>')
def product_detail(code: str, prod_id: int):
    if prod_id <= 0:
        abort(404, description="Invalid Product ID")
    return {"market": code, "item_id": prod_id}

@app.route('/legacy-catalog')
def legacy_redirect():
    # Dynamically resolve endpoint and redirect with HTTP 301 Permanent
    target = url_for('product_detail', code='US', prod_id=101, _external=True)
    return redirect(target, code=301)
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Trailing Slashes Behavior",
            "callout_text": "A route defined with a trailing slash (e.g. <code>/posts/</code>) acts like a directory; visiting <code>/posts</code> automatically 301-redirects to <code>/posts/</code>. A route without a trailing slash (<code>/posts</code>) returns 404 if accessed with a slash."
        },
        {
            "id": 5,
            "part": 1,
            "title": "Incoming Request Handling & Data Parsing",
            "badge": "Request API",
            "badge_color": "badge-amber",
            "diagram": None,
            "concepts": [
                "<b>The Request Proxy:</b> Global <code>request</code> object encapsulates the full HTTP transaction sent by the user agent.",
                "<b>Query Parameters:</b> Parsed via <code>request.args</code> (a <code>MultiDict</code>). Always use <code>.get('key', default, type=int)</code> for safe casting.",
                "<b>Form & JSON Payloads:</b> HTML form inputs are accessed via <code>request.form</code>. REST JSON bodies are decoded via <code>request.get_json()</code>.",
                "<b>File Uploads:</b> Multipart files reside in <code>request.files</code>. Sanitize filenames using Werkzeug's <code>secure_filename()</code>."
            ],
            "syntax_rows": [
                ("request.args.get(key, default, type)", "Safely parses query string parameters (?q=python&page=2)"),
                ("request.form.get(key) / .getlist(key)", "Retrieves form payload fields from application/x-www-form-urlencoded"),
                ("request.get_json(silent=True)", "Parses incoming application/json body into a Python dict"),
                ("request.headers.get('Header-Name')", "Accesses case-insensitive HTTP request headers"),
                ("request.files['file'].save(path)", "Handles multipart/form-data binary file uploads securely")
            ],
            "filename": "requests_controller.py",
            "code_lang": "python",
            "code": """from flask import Flask, request, jsonify
from werkzeug.utils import secure_filename
import os

app = Flask(__name__)
UPLOAD_DIR = '/var/uploads'

@app.route('/api/v1/search', methods=['GET'])
def search():
    # Safe query param parsing with type coercion
    query = request.args.get('q', default='', type=str)
    page = request.args.get('page', default=1, type=int)
    return jsonify({"query": query, "page": page})

@app.route('/api/v1/users', methods=['POST'])
def create_user():
    if not request.is_json:
        return jsonify({"error": "Content-Type must be application/json"}), 415
    data = request.get_json()
    auth_header = request.headers.get('Authorization', '')
    return jsonify({"received": data, "authenticated": bool(auth_header)}), 201

@app.route('/upload', methods=['POST'])
def upload_avatar():
    file = request.files.get('avatar')
    if file and file.filename:
        filename = secure_filename(file.filename)
        file.save(os.path.join(UPLOAD_DIR, filename))
        return jsonify({"status": "uploaded", "file": filename})
    return jsonify({"error": "No file uploaded"}), 400
""",
            "callout_type": "callout-gotcha",
            "callout_title": "Security Gotcha: Unsanitized File Names",
            "callout_text": "Never trust <code>file.filename</code> directly! An attacker can submit <code>../../../etc/passwd</code> as the filename. Always wrap file names with <code>secure_filename()</code> before persisting to disk."
        },
        {
            "id": 6,
            "part": 1,
            "title": "Responses, HTTP Status, Cookies & Streaming",
            "badge": "Response API",
            "badge_color": "badge-rose",
            "diagram": None,
            "concepts": [
                "<b>View Return Types:</b> Flask views can return a string, a dictionary (auto-converted to JSON), a <code>Response</code> object, or a 3-tuple: <code>(body, status, headers)</code>.",
                "<b>Custom Responses:</b> Use <code>make_response()</code> to mutate headers or set HTTP cookies before dispatching to the client.",
                "<b>Streaming Big Payloads:</b> Use python generators with <code>stream_with_context()</code> to stream large CSVs or Server-Sent Events (SSE) without exhausting RAM."
            ],
            "syntax_rows": [
                ("return jsonify(data), 200", "Returns JSON serialized payload with correct Content-Type header"),
                ("return render_template('...'), 200", "Returns HTML string with text/html content-type"),
                ("resp = make_response(body)", "Creates explicit Flask Response instance for setting cookies/headers"),
                ("resp.set_cookie(key, val, httponly=True)", "Sets browser cookie with security attributes"),
                ("Response(stream_with_context(gen()))", "Streams generator chunks chunk-by-chunk over HTTP connection")
            ],
            "filename": "responses.py",
            "code_lang": "python",
            "code": """from flask import Flask, make_response, jsonify, Response, stream_with_context
import time

app = Flask(__name__)

@app.route('/api/custom-response')
def custom_response():
    # 3-Tuple Return: (Payload, HTTP Status Code, Header Dictionary)
    payload = {"status": "ok", "timestamp": int(time.time())}
    headers = {"X-Server-Version": "3.1.0", "Cache-Control": "no-store"}
    return payload, 200, headers

@app.route('/set-cookie')
def cookie_handler():
    resp = make_response(jsonify({"message": "Cookie set successfully"}))
    resp.set_cookie(
        'auth_token', 'xyz987secure',
        max_age=3600 * 24,
        httponly=True,   # Prevents client-side XSS access
        secure=True,     # Requires HTTPS
        samesite='Lax'   # Mitigates CSRF exploits
    )
    return resp

@app.route('/stream-events')
def stream_data():
    def event_stream():
        for i in range(1, 6):
            yield f"data: Progress {i * 20}%\\n\\n"
            time.sleep(0.2)
    return Response(stream_with_context(event_stream()), mimetype='text/event-stream')
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Return Dictionaries Directly",
            "callout_text": "In Flask 2.x and 3.x, returning a plain Python <code>dict</code> automatically invokes <code>jsonify()</code> and sets <code>Content-Type: application/json</code>. You only need explicit <code>jsonify()</code> when returning lists or custom objects."
        },

        # ----------------------------------------------------------------------
        # PART II: TEMPLATES & MODULAR ARCHITECTURE
        # ----------------------------------------------------------------------
        {
            "id": 7,
            "part": 2,
            "title": "Jinja2 Templating Engine & Context Injection",
            "badge": "View Layer",
            "badge_color": "badge-blue",
            "diagram": None,
            "concepts": [
                "<b>Delimiter Syntax:</b> <code>{{ expression }}</code> renders values, <code>{% statement %}</code> executes logic (loops, blocks), and <code>{# comment #}</code> denotes comments.",
                "<b>Template Inheritance:</b> Base skeleton declares <code>{% block name %}{% endblock %}</code>, which child templates override using <code>{% extends 'base.html' %}</code>.",
                "<b>Filters & Processors:</b> Transform data with pipes (<code>{{ name|upper }}</code>). Register custom filters via <code>@app.template_filter()</code> and inject global variables into all templates via <code>@app.context_processor</code>."
            ],
            "syntax_rows": [
                ("render_template('page.html', **kwargs)", "Renders template from templates directory with variables"),
                ("{% extends 'base.html' %}", "Inherits structure from parent template"),
                ("{% for item in items %} ... {% endfor %}", "Iterates over iterable with loop helpers (loop.index, loop.first)"),
                ("@app.template_filter('name')", "Decorates custom transformation function available in templates"),
                ("@app.context_processor", "Injects dictionary of variables/helpers into every rendered template")
            ],
            "filename": "app.py & base.html",
            "code_lang": "python",
            "code": """from flask import Flask, render_template
from datetime import datetime

app = Flask(__name__)

# Custom Jinja Filter
@app.template_filter('currency')
def format_currency(value: float) -> str:
    return f"${value:,.2f}"

# Global Context Processor: Injects current year into ALL templates
@app.context_processor
def inject_globals():
    return {'current_year': datetime.now().year, 'app_name': 'CloudPortal'}

@app.route('/dashboard')
def dashboard():
    metrics = [{'name': 'Compute', 'cost': 1240.50}, {'name': 'Storage', 'cost': 350.00}]
    return render_template('dashboard.html', metrics=metrics)

# --- Jinja2 Template Syntax (dashboard.html) ---
# {% extends "base.html" %}
# {% block content %}
#   <h2>Welcome to {{ app_name }} ({{ current_year }})</h2>
#   <ul>
#   {% for item in metrics %}
#     <li>{{ loop.index }}. {{ item.name }}: {{ item.cost|currency }}</li>
#   {% endfor %}
#   </ul>
# {% endblock %}
""",
            "callout_type": "callout-gotcha",
            "callout_title": "Security Gotcha: XSS & The |safe Filter",
            "callout_text": "Jinja2 automatically escapes all HTML tags to prevent Cross-Site Scripting (XSS). Only apply the <code>|safe</code> filter when you have strictly sanitized user-generated markup through a sanitizer like Bleach."
        },
        {
            "id": 8,
            "part": 2,
            "title": "Static Assets & Browser Cache Management",
            "badge": "Assets",
            "badge_color": "badge-cyan",
            "diagram": None,
            "concepts": [
                "<b>Default Static Route:</b> Files located inside the <code>static/</code> directory are automatically served under the URL path <code>/static/filename</code>.",
                "<b>Generating Asset Links:</b> Always generate asset URLs via <code>url_for('static', filename='...')</code>. This ensures correct routing across subpaths and reverse proxies.",
                "<b>Cache Invalidation:</b> Browsers aggressively cache static assets. Append a version hash or timestamp query parameter to force browser revalidation upon code deployments."
            ],
            "syntax_rows": [
                ("url_for('static', filename='css/style.css')", "Generates relative URL for static file"),
                ("static_folder='public'", "Configures custom directory on disk for static files"),
                ("static_url_path='/assets'", "Configures custom public URL prefix for serving static files"),
                ("app.config['SEND_FILE_MAX_AGE_DEFAULT']", "Sets HTTP max-age Cache-Control header duration in seconds")
            ],
            "filename": "static_config.py",
            "code_lang": "python",
            "code": """from flask import Flask, url_for
import os

app = Flask(__name__, static_folder='static', static_url_path='/assets')
# Set 1-year browser cache duration for static files in production
app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 31536000

# Cache-Busting Context Processor
ASSET_VERSION = str(int(os.path.getmtime(__file__)))

@app.context_processor
def override_url_for():
    # Overrides url_for for static files to automatically append ?v=VERSION
    def dated_url_for(endpoint, **values):
        if endpoint == 'static':
            filename = values.get('filename', None)
            if filename:
                values['v'] = ASSET_VERSION
        return url_for(endpoint, **values)
    return dict(url_for=dated_url_for)

# Usage in HTML templates:
# <link rel="stylesheet" href="{{ url_for('static', filename='css/main.css') }}">
# Outputs: /assets/css/main.css?v=171928374
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Static Files in Production",
            "callout_text": "Never use Flask to serve static files in production! Configure Nginx or a CDN (Cloudflare, CloudFront) to intercept <code>/static/</code> requests directly from disk, saving your Python workers for dynamic requests."
        },
        {
            "id": 9,
            "part": 2,
            "title": "Modular Blueprints & Route Decoupling",
            "badge": "Architecture",
            "badge_color": "badge-purple",
            "diagram": "blueprints",
            "concepts": [
                "<b>What is a Blueprint?</b> A Blueprint is a modular package of routes, templates, and static assets that can be registered onto any Flask application instance.",
                "<b>Isolation & Portability:</b> Blueprints have their own URL prefixes, custom template folders, static asset paths, and isolated error handlers.",
                "<b>Prefix & Subdomain Routing:</b> Blueprints support URL nesting (e.g. <code>url_prefix='/api/v1'</code>) and subdomain dispatching (e.g. <code>subdomain='admin'</code>)."
            ],
            "syntax_rows": [
                ("Blueprint(name, import_name, url_prefix=None)", "Instantiates a modular blueprint component"),
                ("app.register_blueprint(bp, url_prefix='/api')", "Mounts blueprint into application with optional prefix override"),
                ("url_for('blueprint_name.view_function')", "Resolves endpoint namespaced to the blueprint"),
                ("@bp.before_request", "Registers a pre-request hook that runs ONLY for routes inside this blueprint")
            ],
            "filename": "auth_blueprint.py",
            "code_lang": "python",
            "code": """from flask import Blueprint, jsonify, url_for

# Define isolated Authentication Blueprint with prefix
auth_bp = Blueprint('auth', __name__, url_prefix='/auth')

@auth_bp.before_request
def auth_precheck():
    # Runs ONLY for routes matching /auth/*
    pass

@auth_bp.route('/login', methods=['POST'])
def login():
    return jsonify({"status": "authenticated", "token": "jwt-xyz"})

@auth_bp.route('/profile')
def profile():
    return jsonify({"user": "admin", "role": "staff"})

# Mount in app: app.register_blueprint(auth_bp)
# Reverse URL lookup: url_for('auth.login') -> '/auth/login'
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Blueprint Isolation",
            "callout_text": "Give each blueprint its own dedicated directory containing its views, models, and forms (e.g. <code>app/auth/</code>, <code>app/billing/</code>). This modular layout allows teams to work independently without code conflicts."
        },
        {
            "id": 10,
            "part": 2,
            "title": "Application Factory Pattern & Enterprise Layout",
            "badge": "Design Patterns",
            "badge_color": "badge-emerald",
            "diagram": None,
            "concepts": [
                "<b>The Factory Pattern:</b> Instead of creating a global <code>app</code> variable, encapsulate creation inside a function <code>create_app(config_class)</code>.",
                "<b>Eliminating Circular Imports:</b> Extensions (db, login, migrate) are instantiated globally without arguments, then bound to the app inside the factory via <code>ext.init_app(app)</code>.",
                "<b>Enterprise Directory Layout:</b> Clean separation of configuration, blueprints, models, templates, and automated tests."
            ],
            "syntax_rows": [
                ("ext = SQLAlchemy()", "Instantiates extension unattached to any app"),
                ("ext.init_app(app)", "Binds extension to the specific application instance inside factory"),
                ("create_app(config_name)", "Standard factory signature returning configured Flask instance")
            ],
            "filename": "app/__init__.py & tree",
            "code_lang": "python",
            "code": """from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate

# 1. Instantiate extensions globally (unattached)
db = SQLAlchemy()
migrate = Migrate()

def create_app(config_class='config.DevelopmentConfig') -> Flask:
    # 2. Instantiate application instance inside factory
    app = Flask(__name__)
    app.config.from_object(config_class)

    # 3. Bind extensions to app
    db.init_app(app)
    migrate.init_app(app, db)

    # 4. Register modular blueprints
    from app.auth.views import auth_bp
    from app.api.views import api_bp
    app.register_blueprint(auth_bp, url_prefix='/auth')
    app.register_blueprint(api_bp, url_prefix='/api/v1')

    return app

# Enterprise Directory Layout:
# ├── app/
# │   ├── __init__.py      <- create_app() & ext instances
# │   ├── models.py        <- SQLAlchemy data models
# │   ├── auth/            <- Auth Blueprint (views, forms)
# │   └── api/             <- REST API Blueprint
# ├── config.py            <- Dev, Test, Prod config classes
# ├── tests/               <- pytest test suite
# └── wsgi.py              <- Entry point for Gunicorn: app = create_app()
""",
            "callout_type": "callout-info",
            "callout_title": "Why Application Factory is Essential",
            "callout_text": "The factory pattern enables you to instantiate multiple instances with different configs (e.g. testing config with an in-memory SQLite database, production config with PostgreSQL) in the same process."
        },
        {
            "id": 11,
            "part": 2,
            "title": "Configuration Management & Environments",
            "badge": "DevOps & Config",
            "badge_color": "badge-amber",
            "diagram": None,
            "concepts": [
                "<b>app.config Object:</b> Subclasses Python's built-in <code>dict</code> with support for uppercase key conventions and multiple loading strategies.",
                "<b>Class-Based Hierarchy:</b> Maintain a base <code>Config</code> class with inherited <code>DevelopmentConfig</code>, <code>TestingConfig</code>, and <code>ProductionConfig</code> subclasses.",
                "<b>Secrets Separation:</b> Read sensitive API keys and secrets strictly from environment variables using <code>os.environ.get()</code>; never hardcode credentials into Git."
            ],
            "syntax_rows": [
                ("app.config.from_object('config.ProductionConfig')", "Loads configuration directly from Python class"),
                ("app.config.from_prefixed_env(prefix='FLASK')", "Automatically imports all OS environment variables starting with FLASK_"),
                ("app.config.from_file('config.json', load=json.load)", "Loads config dictionary from external JSON or YAML file"),
                ("instance_relative_config=True", "Enables local instance/ folder for unversioned machine-specific secrets")
            ],
            "filename": "config.py",
            "code_lang": "python",
            "code": """import os
from datetime import timedelta

class BaseConfig:
    # Base configuration with sensible defaults.
    SECRET_KEY = os.environ.get('SECRET_KEY', 'dev-insecure-fallback-key')
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    PERMANENT_SESSION_LIFETIME = timedelta(days=7)

class DevelopmentConfig(BaseConfig):
    DEBUG = True
    SQLALCHEMY_DATABASE_URI = os.environ.get('DEV_DATABASE_URL', 'sqlite:///dev.db')

class TestingConfig(BaseConfig):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'
    WTF_CSRF_ENABLED = False

class ProductionConfig(BaseConfig):
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL')
    SESSION_COOKIE_SECURE = True
    REMEMBER_COOKIE_SECURE = True

# Dictionary lookup for factory instantiation
config_by_name = {
    'dev': DevelopmentConfig,
    'test': TestingConfig,
    'prod': ProductionConfig
}
""",
            "callout_type": "callout-gotcha",
            "callout_title": "Security Gotcha: SECRET_KEY in Production",
            "callout_text": "If <code>SECRET_KEY</code> is compromised or left as a default fallback string, attackers can forge arbitrary session cookies and impersonate any administrative user. Generate secrets via <code>python -c 'import secrets; print(secrets.token_hex(32))'</code>."
        },

        # ----------------------------------------------------------------------
        # PART III: REQUEST LIFECYCLES, DATA & FORMS
        # ----------------------------------------------------------------------
        {
            "id": 12,
            "part": 3,
            "title": "Request Lifecycle Hooks & WSGI Middleware",
            "badge": "Lifecycle Pipeline",
            "badge_color": "badge-purple",
            "diagram": "lifecycle",
            "concepts": [
                "<b>Hook Pipeline:</b> Flask provides lifecycle decorators that intercept execution before the view is reached, after the view produces a response, and during connection teardown.",
                "<b>Short-Circuiting:</b> If <code>@before_request</code> returns a value (e.g. a redirect or JSON error), the target view function is skipped entirely.",
                "<b>WSGI Middleware:</b> Wraps <code>app.wsgi_app</code> to inspect or mutate raw WSGI <code>environ</code> dictionaries before Flask even begins routing."
            ],
            "syntax_rows": [
                ("@app.before_request", "Runs before every request; returning a response halts execution early"),
                ("@app.after_request(func(response))", "Mutates outgoing response (e.g., adding security headers, cookies)"),
                ("@app.teardown_request(func(exception))", "Runs after response delivery; always executes even if an error occurred"),
                ("@app.teardown_appcontext(func(exc))", "Cleans up application-level resources (closes DB connections, pools)"),
                ("app.wsgi_app = Middleware(app.wsgi_app)", "Standard PEP 3333 WSGI middleware wrapping pattern")
            ],
            "filename": "lifecycle_hooks.py",
            "code_lang": "python",
            "code": """from flask import Flask, request, g, jsonify
import time

app = Flask(__name__)

@app.before_request
def start_timer_and_auth():
    g.start = time.time()
    if request.path.startswith('/admin') and not request.headers.get('X-Key'):
        return jsonify({"error": "Unauthorized"}), 401

@app.after_request
def add_security_headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    return response

@app.teardown_request
def cleanup_resources(exception=None):
    # Guaranteed to execute even on error: clean up DB sessions
    pass
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: teardown_request Always Runs",
            "callout_text": "Unlike <code>after_request</code> (which is bypassed if an unhandled exception crashes the view), <code>teardown_request</code> is guaranteed to execute. Always place database session closing or rollback logic in teardown handlers."
        },
        {
            "id": 13,
            "part": 3,
            "title": "Error Handling & Structured Application Logging",
            "badge": "Observability",
            "badge_color": "badge-rose",
            "diagram": None,
            "concepts": [
                "<b>Error Boundary:</b> <code>@app.errorhandler(code_or_exception)</code> intercepts errors and renders custom HTML or JSON responses instead of crashing.",
                "<b>Custom API Exceptions:</b> Subclass <code>HTTPException</code> or Python's <code>Exception</code> with standardized status codes and serializable payload dictionaries.",
                "<b>Production Logging:</b> Access <code>app.logger</code> (standard Python <code>logging.Logger</code>). Attach <code>RotatingFileHandler</code> or structured JSON formatters."
            ],
            "syntax_rows": [
                ("@app.errorhandler(404)", "Catches HTTP 404 Not Found errors globally"),
                ("@app.errorhandler(Exception)", "Catches all unhandled exceptions (HTTP 500 error boundary)"),
                ("app.logger.info('msg', extra={...})", "Emits structured diagnostic logs through Flask's logger"),
                ("RotatingFileHandler(filename, maxBytes, backupCount)", "Rotates log files automatically to prevent disk overflow")
            ],
            "filename": "errors_and_logs.py",
            "code_lang": "python",
            "code": """from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException
import logging
from logging.handlers import RotatingFileHandler

app = Flask(__name__)

# Configure Rotating Production Logger
log_handler = RotatingFileHandler('app.log', maxBytes=10_000_000, backupCount=5)
log_handler.setFormatter(logging.Formatter(
    '[%(asctime)s] %(levelname)s in %(module)s: %(message)s'
))
app.logger.addHandler(log_handler)
app.logger.setLevel(logging.INFO)

# Domain Specific Custom Exception
class BusinessRuleViolation(Exception):
    def __init__(self, message: str, code: str = 'RULE_VIOLATION'):
        super().__init__(message)
        self.message = message
        self.code = code

@app.errorhandler(BusinessRuleViolation)
def handle_business_error(err: BusinessRuleViolation):
    app.logger.warning(f"Domain error: {err.message} on {request.path}")
    return jsonify({"error": err.code, "message": err.message}), 422

@app.errorhandler(HTTPException)
def handle_http_exception(e: HTTPException):
    # Formats all standard HTTP errors (404, 403, 405) as consistent JSON.
    return jsonify({"code": e.code, "name": e.name, "description": e.description}), e.code
""",
            "callout_type": "callout-info",
            "callout_title": "Catching HTTPException Safely",
            "callout_text": "When creating a global <code>@app.errorhandler(Exception)</code>, always re-raise or explicitly check for <code>isinstance(e, HTTPException)</code>, otherwise standard HTTP redirects (302) and 404s will be converted into 500 Internal Server Errors."
        },
        {
            "id": 14,
            "part": 3,
            "title": "Database Integration with Flask-SQLAlchemy 2.0+",
            "badge": "Data & ORM",
            "badge_color": "badge-emerald",
            "diagram": "database",
            "concepts": [
                "<b>Modern SQLAlchemy 2.0 Syntax:</b> Use <code>Mapped[]</code> and <code>mapped_column()</code> typing rather than legacy <code>db.Column()</code> definitions.",
                "<b>Relational Mapping:</b> Model 1-to-Many relationships via <code>db.relationship(back_populates='...')</code> with explicit <code>ForeignKey</code> constraints.",
                "<b>Transactions & Queries:</b> Execute <code>db.session.execute(db.select(Model))</code>. Commits persist changes; rollback reverts on error.",
                "<b>Alembic Migrations:</b> <code>Flask-Migrate</code> tracks model changes and generates non-destructive schema migration scripts."
            ],
            "syntax_rows": [
                ("db.session.add(instance)", "Stages a new record inside the current database transaction"),
                ("db.session.commit()", "Flushes changes and commits the transaction to the database engine"),
                ("db.session.execute(select(Model).where(...))", "Executes modern SQLAlchemy 2.0 select query"),
                ("scalar_one_or_none()", "Extracts single model instance or returns None if not found"),
                ("flask db migrate -m 'msg' && flask db upgrade", "Generates Alembic migration script and applies it to DB")
            ],
            "filename": "models.py",
            "code_lang": "python",
            "code": """from flask_sqlalchemy import SQLAlchemy
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy import String, Integer, ForeignKey, select
from typing import List

class Base(DeclarativeBase): pass
db = SQLAlchemy(model_class=Base)

class User(db.Model):
    __tablename__ = 'users'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(String(64), unique=True)
    posts: Mapped[List["Post"]] = relationship(back_populates="author")

class Post(db.Model):
    __tablename__ = 'posts'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(128))
    user_id: Mapped[int] = mapped_column(ForeignKey('users.id'))
    author: Mapped["User"] = relationship(back_populates="posts")

# 2.0 Query: db.session.execute(select(User).where(User.id == 1)).scalar_one_or_none()
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Session Management in Flask",
            "callout_text": "Flask-SQLAlchemy binds <code>db.session</code> to the active RequestContext and automatically removes it during teardown. You never need to call <code>db.session.close()</code> manually in your views."
        },
        {
            "id": 15,
            "part": 3,
            "title": "Forms & Validation with Flask-WTF & WTForms",
            "badge": "Forms & Validation",
            "badge_color": "badge-blue",
            "diagram": None,
            "concepts": [
                "<b>Declarative Forms:</b> Define form structures as Python classes by subclassing <code>FlaskForm</code>.",
                "<b>Automatic CSRF Defense:</b> Flask-WTF automatically generates and validates anti-CSRF tokens embedded within HTML forms.",
                "<b>Validators:</b> Enforce data constraints using built-in validators (<code>DataRequired</code>, <code>Email</code>, <code>Length</code>, <code>EqualTo</code>) or custom validator methods."
            ],
            "syntax_rows": [
                ("form.validate_on_submit()", "Returns True if request is POST/PUT and all field validators pass"),
                ("{{ form.hidden_tag() }}", "Renders hidden CSRF security token field in Jinja2 template"),
                ("StringField / PasswordField", "Standard HTML input types mapped to Python classes"),
                ("ValidationError('Message')", "Raises custom validation error inside def validate_field(self, field)")
            ],
            "filename": "forms.py & view.py",
            "code_lang": "python",
            "code": """from flask_wtf import FlaskForm
from wtforms import StringField, PasswordField, SubmitField
from wtforms.validators import DataRequired, Email, Length, EqualTo, ValidationError

class RegistrationForm(FlaskForm):
    username = StringField('Username', validators=[DataRequired(), Length(min=3, max=25)])
    email = StringField('Email', validators=[DataRequired(), Email()])
    password = PasswordField('Password', validators=[DataRequired(), Length(min=8)])
    confirm_password = PasswordField('Confirm', validators=[DataRequired(), EqualTo('password')])
    submit = SubmitField('Sign Up')

    # Custom field validator
    def validate_username(self, field):
        if field.data.lower() in ['admin', 'root', 'superuser']:
            raise ValidationError('This username is reserved.')

# In View Controller:
# -------------------------------------------------------------
# @app.route('/register', methods=['GET', 'POST'])
# def register():
#     form = RegistrationForm()
#     if form.validate_on_submit():
#         # Form is valid; persist user to DB
#         return redirect(url_for('login'))
#     return render_template('register.html', form=form)
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Rendering Field Errors",
            "callout_text": "Iterate through <code>field.errors</code> in your Jinja templates to display contextual bootstrap or tailwind validation alerts: <code>{% for err in form.email.errors %}&lt;span class='err'&gt;{{ err }}&lt;/span&gt;{% endfor %}</code>."
        },

        # ----------------------------------------------------------------------
        # PART IV: AUTHENTICATION, APIS & ADVANCED FEATURES
        # ----------------------------------------------------------------------
        {
            "id": 16,
            "part": 4,
            "title": "User Authentication & Sessions with Flask-Login",
            "badge": "Authentication",
            "badge_color": "badge-amber",
            "diagram": "auth",
            "concepts": [
                "<b>Password Cryptography:</b> Never store plaintext passwords! Always use Werkzeug's <code>generate_password_hash()</code> and <code>check_password_hash()</code> (scrypt/pbkdf2).",
                "<b>Session State with Flask-Login:</b> Manages user login state via signed session cookies, providing the <code>current_user</code> proxy and <code>@login_required</code> decorator.",
                "<b>User Loader Callback:</b> Re-hydrates user object from the database using the user ID stored in the session cookie."
            ],
            "syntax_rows": [
                ("login_user(user, remember=True)", "Establishes logged-in session for user entity"),
                ("logout_user()", "Clears user session and destroys the authentication cookie"),
                ("@login_required", "Protects view from unauthenticated access (redirects to login_view)"),
                ("current_user.is_authenticated", "Boolean check on whether active requester is logged in"),
                ("@login_manager.user_loader", "Required callback returning User model given string ID")
            ],
            "filename": "auth_controller.py",
            "code_lang": "python",
            "code": """from flask import Flask, request, redirect, url_for
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
login_manager = LoginManager(app)
login_manager.login_view = 'auth.login'

class User(UserMixin):
    def __init__(self, id, username, pw_hash):
        self.id, self.username, self.pw_hash = str(id), username, pw_hash

@login_manager.user_loader
def load_user(user_id: str):
    return User(user_id, "alice", "$scrypt$...")

@app.route('/login', methods=['POST'])
def login():
    user = load_user("1")
    if user and check_password_hash(user.pw_hash, request.form.get('password', '')):
        login_user(user, remember=True)
        return redirect(url_for('dashboard'))
    return "Invalid credentials", 401

@app.route('/dashboard')
@login_required
def dashboard():
    return f"Welcome {current_user.username}!"
""",
            "callout_type": "callout-gotcha",
            "callout_title": "Security Gotcha: Session Fixation & Cookie Flags",
            "callout_text": "Always set <code>SESSION_COOKIE_HTTPONLY=True</code>, <code>SESSION_COOKIE_SECURE=True</code>, and <code>SESSION_COOKIE_SAMESITE='Lax'</code> in production to block cookie theft via XSS or CSRF."
        },
        {
            "id": 17,
            "part": 4,
            "title": "RESTful APIs, JWT Authentication & Flask-CORS",
            "badge": "REST & APIs",
            "badge_color": "badge-cyan",
            "diagram": None,
            "concepts": [
                "<b>Stateless Token Auth:</b> For mobile apps and Single Page Applications (React/Vue), use JSON Web Tokens (JWT) via <code>Flask-JWT-Extended</code>.",
                "<b>Token Lifecycle:</b> Client exchanges credentials for an <code>access_token</code> (short-lived) and <code>refresh_token</code> (long-lived).",
                "<b>CORS (Cross-Origin Resource Sharing):</b> Enable <code>Flask-CORS</code> to allow browser clients hosted on different origins to access your API."
            ],
            "syntax_rows": [
                ("create_access_token(identity=user_id)", "Generates signed cryptographic JWT access token"),
                ("@jwt_required()", "Restricts API route to requests bearing valid Bearer JWT header"),
                ("get_jwt_identity()", "Extracts user identity payload embedded inside the active token"),
                ("CORS(app, resources={r'/api/*': {'origins': '*'}})", "Configures Cross-Origin headers for API endpoints")
            ],
            "filename": "jwt_api.py",
            "code_lang": "python",
            "code": """from flask import Flask, jsonify, request
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from flask_cors import CORS
from datetime import timedelta

app = Flask(__name__)
app.config['JWT_SECRET_KEY'] = 'jwt-super-secret'
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=1)

jwt = JWTManager(app)
CORS(app, resources={r"/api/*": {"origins": "https://myapp.com"}})

@app.route('/api/auth/token', methods=['POST'])
def obtain_token():
    data = request.get_json() or {}
    username = data.get('username')
    password = data.get('password')

    # Authenticate credentials against database
    if username == "dev" and password == "pass123":
        access_token = create_access_token(identity=username)
        return jsonify({"access_token": access_token, "token_type": "Bearer"}), 200
    return jsonify({"error": "Bad username or password"}), 401

@app.route('/api/protected/profile', methods=['GET'])
@jwt_required()
def user_profile():
    # Identity extracted directly from cryptographically validated Bearer header
    current_user = get_jwt_identity()
    return jsonify({"user": current_user, "tier": "premium"}), 200
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Token Revocation Blocklist",
            "callout_text": "JWTs cannot be natively revoked once issued. Use <code>@jwt.token_in_blocklist_loader</code> with Redis to store revoked token IDs (JTI) when users log out before the expiration window."
        },
        {
            "id": 18,
            "part": 4,
            "title": "Decoupled Event Signals with Blinker",
            "badge": "Event System",
            "badge_color": "badge-rose",
            "diagram": None,
            "concepts": [
                "<b>Signals vs Lifecycle Hooks:</b> While hooks can alter responses or abort requests, signals are strictly 1-to-many publish-subscribe notifications for decoupled observation.",
                "<b>Core Built-in Signals:</b> <code>request_started</code>, <code>request_finished</code>, <code>template_rendered</code>, <code>got_request_exception</code>.",
                "<b>Custom Domain Signals:</b> Create your own application signals (e.g. <code>user_registered</code>, <code>payment_completed</code>) using the <code>blinker</code> library."
            ],
            "syntax_rows": [
                ("signals = blinker.Namespace()", "Creates isolated namespace for custom signals"),
                ("my_signal = signals.signal('name')", "Defines named signal emitter"),
                ("my_signal.send(sender, **kwargs)", "Broadcasts signal event to all registered receiver functions"),
                ("@my_signal.connect_via(app)", "Connects subscriber to events originating from specific app instance")
            ],
            "filename": "signals_demo.py",
            "code_lang": "python",
            "code": """from flask import Flask, request
from blinker import Namespace
from flask.signals import request_finished

app = Flask(__name__)

# 1. Define custom event signals namespace
domain_signals = Namespace()
order_completed = domain_signals.signal('order-completed')

# 2. Define subscriber / listener functions
def send_receipt_email(sender, **kwargs):
    order_id = kwargs.get('order_id')
    user_email = kwargs.get('email')
    print(f"📧 Notification worker: Sending receipt for Order #{order_id} to {user_email}")

def log_audit_trail(sender, **kwargs):
    print(f"📝 Audit log: Order #{kwargs.get('order_id')} successfully closed.")

# Connect subscribers to the signal
order_completed.connect(send_receipt_email)
order_completed.connect(log_audit_trail)

@app.route('/checkout', methods=['POST'])
def checkout():
    # Process payment...
    order_id = 9481
    # 3. Emit signal: Subscribers execute without cluttering checkout view logic
    order_completed.send(app, order_id=order_id, email="buyer@domain.com")
    return {"status": "success", "order_id": order_id}
""",
            "callout_type": "callout-info",
            "callout_title": "Why Use Signals?",
            "callout_text": "Signals allow you to attach analytics tracking, audit logs, and notification dispatchers without modifying the core business logic of your view functions, keeping your code clean and testable."
        },
        {
            "id": 19,
            "part": 4,
            "title": "Asynchronous Views & Background Tasks",
            "badge": "Async & Workers",
            "badge_color": "badge-purple",
            "diagram": None,
            "concepts": [
                "<b>Async Views in Flask 2/3:</b> Flask supports <code>async def</code> views natively (via <code>asgiref</code>). Great for non-blocking I/O, external HTTP requests, and microservice queries.",
                "<b>Async Limitations:</b> Standard Flask remains a WSGI framework at its core. Blocking database drivers (like non-async SQLAlchemy) will still block the worker thread.",
                "<b>Offloading Heavy Computations:</b> Use distributed task queues like <b>Celery</b> or <b>RQ</b> (Redis Queue) for long jobs (PDF rendering, batch emails, image processing)."
            ],
            "syntax_rows": [
                ("async def my_view():", "Defines asynchronous coroutine view in Flask 2.x/3.x"),
                ("await async_client.get(url)", "Awaits non-blocking asynchronous I/O operation"),
                ("pip install flask[async]", "Installs optional async dependencies (asgiref)"),
                ("task.delay(*args)", "Dispatches asynchronous background task to Celery / Redis worker")
            ],
            "filename": "async_and_tasks.py",
            "code_lang": "python",
            "code": """from flask import Flask, jsonify
import asyncio
import httpx  # Async HTTP client

app = Flask(__name__)

# Native Async View Function in Flask 3.x
@app.route('/api/weather/<city>')
async def fetch_weather(city: str):
    async with httpx.AsyncClient() as client:
        # Concurrent asynchronous outbound API queries
        res_weather, res_air = await asyncio.gather(
            client.get(f"https://api.example.com/weather?q={city}"),
            client.get(f"https://api.example.com/air-quality?q={city}")
        )
    return jsonify({
        "city": city,
        "temp": res_weather.json().get('temp'),
        "aqi": res_air.json().get('aqi')
    })

# Celery Background Worker Task Definition:
# -------------------------------------------------------------
# from celery import Celery
# celery_app = Celery('tasks', broker='redis://localhost:6379/0')
#
# @celery_app.task
# def generate_pdf_report(user_id):
#     # Heavy computation runs in independent worker process
#     time.sleep(10)
#     return f"Report_{user_id}.pdf"
""",
            "callout_type": "callout-gotcha",
            "callout_title": "Async Caveat: Don't Confuse with FastAPI",
            "callout_text": "Flask's async views run within a WSGI synchronous thread pool using <code>asgiref</code>. If you need 100% native ASGI WebSocket streaming or millions of idle connections, consider Quart (Flask-compatible ASGI)."
        },
        {
            "id": 20,
            "part": 4,
            "title": "Automated Testing with Pytest & Test Client",
            "badge": "Testing & QA",
            "badge_color": "badge-emerald",
            "diagram": None,
            "concepts": [
                "<b>The Test Client:</b> <code>app.test_client()</code> provides an in-memory client that simulates HTTP GET, POST, PUT, and DELETE requests without running a live server.",
                "<b>Pytest Fixtures:</b> Create reusable test fixtures for initializing fresh database schemas and authenticated sessions.",
                "<b>Request Context in Tests:</b> Test isolated helper functions that require <code>request</code> or <code>url_for()</code> using <code>with app.test_request_context():</code>."
            ],
            "syntax_rows": [
                ("client.get('/path', query_string={...})", "Simulates HTTP GET request with query arguments"),
                ("client.post('/path', json={...})", "Simulates HTTP POST with JSON body"),
                ("response.status_code == 200", "Asserts expected HTTP status returned by view"),
                ("response.get_json()", "Decodes test response body as parsed JSON dictionary")
            ],
            "filename": "tests/test_api.py",
            "code_lang": "python",
            "code": """import pytest
from app import create_app, db

@pytest.fixture
def client():
    # 1. Create app with testing configuration
    app = create_app('config.TestingConfig')
    
    with app.app_context():
        db.create_all()  # Build in-memory tables
        yield app.test_client()  # Yield simulated test client
        db.session.remove()
        db.drop_all()    # Clean up after test finishes

def test_api_health_check(client):
    response = client.get('/api/health')
    assert response.status_code == 200
    assert response.get_json() == {"status": "healthy"}

def test_user_creation_validation(client):
    # Test POST request with payload
    payload = {"username": "tester", "email": "tester@domain.com"}
    response = client.post('/api/v1/users', json=payload)
    assert response.status_code == 201
    
    data = response.get_json()
    assert data["username"] == "tester"
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Isolated Test Database",
            "callout_text": "Always configure <code>SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'</code> in your test config. This ensures your unit test suite runs in fractions of a second without touching production databases."
        },

        # ----------------------------------------------------------------------
        # PART V: SECURITY, PRODUCTION & QUICK REFERENCE
        # ----------------------------------------------------------------------
        {
            "id": 21,
            "part": 5,
            "title": "Production Security Hardening & Rate Limiting",
            "badge": "Security",
            "badge_color": "badge-rose",
            "diagram": None,
            "concepts": [
                "<b>Top Vulnerabilities:</b> The OWASP Top 10 applies to Flask: SQL Injection (use SQLAlchemy ORM), XSS (use Jinja autoescaping), CSRF (use Flask-WTF tokens).",
                "<b>Security Headers with Flask-Talisman:</b> Enforces HTTPS, Content Security Policy (CSP), HSTS, and X-Frame-Options in 2 lines of code.",
                "<b>Rate Limiting with Flask-Limiter:</b> Blocks brute-force attacks and DDoS by capping requests per IP (e.g. <code>5 per minute</code> on login)."
            ],
            "syntax_rows": [
                ("Talisman(app, content_security_policy=...)", "Enforces HTTPS, CSP, HSTS, and secure security headers"),
                ("limiter = Limiter(get_remote_address, app=app)", "Initializes Redis-backed IP rate limiter"),
                ("@limiter.limit('5 per minute')", "Applies strict rate limit quota to vulnerable endpoint")
            ],
            "filename": "security_hardening.py",
            "code_lang": "python",
            "code": """from flask import Flask, jsonify
from flask_talisman import Talisman
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

app = Flask(__name__)

# 1. Enforce HTTPS & Strict HTTP Security Headers
Talisman(
    app,
    force_https=True,
    strict_transport_security=True,
    session_cookie_secure=True,
    content_security_policy={
        'default-src': "'self'",
        'script-src': "'self' https://cdn.jsdelivr.net"
    }
)

# 2. Rate Limiting: 200/day global default; Redis storage
limiter = Limiter(
    get_remote_address,
    app=app,
    default_limits=["200 per day", "50 per hour"],
    storage_uri="redis://localhost:6379/1"
)

@app.route('/api/auth/login', methods=['POST'])
@limiter.limit("5 per minute")  # Anti-Brute Force Protection
def login():
    return jsonify({"message": "Rate-limited login checkpoint"})
""",
            "callout_type": "callout-gotcha",
            "callout_title": "Security Gotcha: Reverse Proxy IP Spoofing",
            "callout_text": "Behind Nginx, <code>request.remote_addr</code> defaults to 127.0.0.1! You MUST wrap your app with Werkzeug's <code>ProxyFix(app.wsgi_app, x_for=1, x_proto=1)</code> to safely extract the client's true IP."
        },
        {
            "id": 22,
            "part": 5,
            "title": "Production Deployment: Gunicorn, Nginx & Docker",
            "badge": "DevOps",
            "badge_color": "badge-blue",
            "diagram": "production",
            "concepts": [
                "<b>Why NOT 'flask run' in Production?</b> The development server is single-threaded, lacks process management, and cannot handle load or slow clients.",
                "<b>WSGI Application Server (Gunicorn):</b> Spawns a master process with multiple worker processes: <code>workers = (2 * CPU_CORES) + 1</code>.",
                "<b>Nginx Reverse Proxy:</b> Terminates TLS/SSL, buffers slow clients, enforces DDoS protections, and serves static files directly from disk.",
                "<b>Docker Containerization:</b> Packages application, dependencies, and WSGI entry points into an immutable, reproducible container."
            ],
            "syntax_rows": [
                ("gunicorn -w 4 -b 0.0.0.0:8000 'wsgi:app'", "Launches 4 Gunicorn worker processes binding to port 8000"),
                ("ProxyFix(app.wsgi_app, x_for=1, x_proto=1)", "Middleware trusting X-Forwarded-For and X-Forwarded-Proto from Nginx"),
                ("proxy_pass http://unix:/tmp/gunicorn.sock;", "Nginx directive routing traffic to Gunicorn domain socket")
            ],
            "filename": "Dockerfile & nginx.conf",
            "code_lang": "bash",
            "code": """# Production Dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt gunicorn
COPY . .
EXPOSE 8000
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:8000", "wsgi:app"]

# --- Nginx Reverse Proxy (nginx.conf) ---
# server {
#     listen 80;
#     server_name api.example.com;
#     location /static/ { alias /app/static/; expires 30d; }
#     location / {
#         proxy_pass http://127.0.0.1:8000;
#         proxy_set_header Host $host;
#         proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
#     }
# }
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Gunicorn Worker Types",
            "callout_text": "For standard DB-bound web apps, default sync workers are ideal. If your views make many long external API calls or SSE streams, use Gevent or Uvicorn workers: <code>gunicorn -k uvicorn.workers.UvicornWorker</code>."
        },
        {
            "id": 23,
            "part": 5,
            "title": "Custom CLI Commands with Click",
            "badge": "CLI Tooling",
            "badge_color": "badge-cyan",
            "diagram": None,
            "concepts": [
                "<b>Click Integration:</b> Flask's CLI is built on the Click library. Register custom management scripts that automatically run inside the Application Context.",
                "<b>Subcommand Groups:</b> Group related commands under namespaces (e.g. <code>flask db ...</code>, <code>flask user create</code>).",
                "<b>CLI Parameters:</b> Accept options, positional arguments, and prompt for sensitive inputs (passwords) securely."
            ],
            "syntax_rows": [
                ("@app.cli.command('name')", "Registers a new top-level CLI command callable via flask name"),
                ("@click.argument('name')", "Binds required positional argument from terminal"),
                ("@click.option('--flag', default=...)", "Binds optional named CLI flag with default values"),
                ("click.prompt('Password', hide_input=True)", "Interactively prompts user for hidden terminal input")
            ],
            "filename": "cli_commands.py",
            "code_lang": "python",
            "code": """from flask import Flask
import click
from werkzeug.security import generate_password_hash

app = Flask(__name__)

# Register Custom Management Command: $ flask create-admin
@app.cli.command("create-admin")
@click.argument("username")
@click.option("--email", prompt="Admin Email", help="Administrator contact email.")
@click.password_option(help="Secure administrative password.")
def create_admin(username, email, password):
    # Creates a superuser account directly inside the database.
    click.echo(f"Creating administrative account for {username} ({email})...")
    
    # Executed within Flask's Application Context: DB access is safe
    hashed_pw = generate_password_hash(password)
    # db.session.add(User(username=username, email=email, password_hash=hashed_pw))
    # db.session.commit()
    
    click.secho(f"✓ Superuser {username} created successfully!", fg="green", bold=True)

# Register Command Group: $ flask seed users --count 50
seed_cli = click.Group("seed", help="Database seeding utilities.")

@seed_cli.command("users")
@click.option("--count", default=10, help="Number of fake users to generate.")
def seed_users(count):
    click.echo(f"Seeding {count} users into test database...")

app.cli.add_command(seed_cli)
""",
            "callout_type": "callout-pro",
            "callout_title": "Pro-Tip: Background Cron Jobs via CLI",
            "callout_text": "Custom CLI commands are the cleanest way to execute scheduled cron jobs (e.g. daily digest emails, backup exports) because Flask automatically initializes configs and DB connections for you."
        },
        {
            "id": 24,
            "part": 5,
            "title": "Quick Reference Cheat Sheet & Ecosystem Map",
            "badge": "Quick Reference",
            "badge_color": "badge-amber",
            "diagram": None,
            "concepts": [
                "<b>Core Decorators Summary:</b> Instant lookup of every standard Flask decorator and their lifecycle roles.",
                "<b>Request & Response Attributes:</b> Complete reference table of methods and properties available on the request proxy.",
                "<b>Curated Extension Ecosystem:</b> The standard production extensions used by top Python engineering teams."
            ],
            "syntax_rows": [
                ("@app.route(rule, methods)", "Registers HTTP URL route and allowed verbs"),
                ("@app.before_request", "Pre-request hook; can return response to short-circuit"),
                ("@app.after_request", "Post-request hook; receives and returns response object"),
                ("@app.teardown_request", "Teardown hook; always executes even after unhandled exceptions"),
                ("@app.errorhandler(code)", "Catches HTTP or Python exceptions globally"),
                ("@app.template_filter(name)", "Registers custom Jinja2 template filter"),
                ("@app.context_processor", "Injects global variables into all Jinja2 templates")
            ],
            "filename": "cheat_sheet.md",
            "code_lang": "python",
            "code": """# TOP RECOMMENDED FLASK PRODUCTION EXTENSIONS
# -------------------------------------------------------------
# Database & ORM:      Flask-SQLAlchemy  (SQLAlchemy 2.0 ORM integration)
# Database Migrations: Flask-Migrate     (Alembic schema version control)
# Forms & Validation:  Flask-WTF         (WTForms + CSRF security defense)
# User Authentication: Flask-Login       (Session-based user management)
# REST API Tokens:     Flask-JWT-Extended(Stateless JWT token handling)
# Cross-Origin (CORS): Flask-CORS        (Cross-Origin HTTP headers)
# Rate Limiting:       Flask-Limiter     (Redis-backed IP rate limiter)
# Security Headers:    Flask-Talisman    (CSP, HSTS, Secure cookies)
# Admin Dashboard:     Flask-Admin       (Instant CRUD administration UI)
# Background Workers:  Celery / RQ       (Distributed task queue workers)
# Caching:             Flask-Caching     (Memcached, Redis, SimpleCache)
# Mail Notifications:  Flask-Mailman     (Modern transactional email)
""",
            "callout_type": "callout-pro",
            "callout_title": "Summary of Flask 3.x Milestones",
            "callout_text": "Flask 3.0 dropped legacy Python support (<3.8), officially integrated Blinker into core dependencies, fully embraced modern type hints, and stabilized asynchronous view execution."
        }
    ]

def get_parts():
    return [
        {
            "num": "I",
            "title": "CORE ARCHITECTURE & FUNDAMENTALS",
            "desc": "Foundational WSGI mechanics, application contexts, routing engine, and HTTP request-response processing."
        },
        {
            "num": "II",
            "title": "TEMPLATES & MODULAR ARCHITECTURE",
            "desc": "Jinja2 engine, static asset optimization, Blueprint routing, Application Factory pattern, and config management."
        },
        {
            "num": "III",
            "title": "REQUEST LIFECYCLES, DATA & FORMS",
            "desc": "Hook pipeline, WSGI middleware, structured logging, modern SQLAlchemy 2.0 ORM, and WTForms validation."
        },
        {
            "num": "IV",
            "title": "AUTHENTICATION, APIS & ADVANCED FEATURES",
            "desc": "Session security, Flask-Login, JWT token APIs, Blinker signals, async views, and automated Pytest test suites."
        },
        {
            "num": "V",
            "title": "SECURITY, PRODUCTION & QUICK REFERENCE",
            "desc": "Hardening against OWASP vulnerabilities, Gunicorn & Nginx deployment, Click CLI tooling, and master syntax cheat sheet."
        }
    ]
