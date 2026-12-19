"""
Vector SVG Diagram Generator for Flask Complete Guide
Generates crisp, high-resolution vector SVGs with modern gradients, drop shadows, and typography.
"""

def get_diagram_1_ecosystem():
    """Diagram 1: Flask Ecosystem & WSGI Architecture"""
    return '''
<svg viewBox="0 0 900 320" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <linearGradient id="gradClient" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3b82f6"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
    <linearGradient id="gradServer" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#06b6d4"/>
      <stop offset="100%" stop-color="#0891b2"/>
    </linearGradient>
    <linearGradient id="gradWsgi" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#8b5cf6"/>
      <stop offset="100%" stop-color="#6d28d9"/>
    </linearGradient>
    <linearGradient id="gradCore" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
    <linearGradient id="gradExt" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#d97706"/>
    </linearGradient>
    <filter id="shadow" x="-5%" y="-10%" width="110%" height="130%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#000000" flood-opacity="0.35"/>
    </filter>
    <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
    </marker>
    <marker id="arrowGreen" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#34d399"/>
    </marker>
  </defs>

  <!-- Background Canvas -->
  <rect width="900" height="320" rx="16" fill="#0f172a" stroke="#1e293b" stroke-width="2"/>
  
  <!-- Section Title & Subtitle -->
  <text x="30" y="38" fill="#f8fafc" font-size="16" font-weight="700" font-family="system-ui, sans-serif">FLASK CORE ARCHITECTURE &amp; WSGI ECOSYSTEM</text>
  <text x="30" y="58" fill="#64748b" font-size="12" font-family="system-ui, sans-serif">From Client HTTP Request to Python WSGI Layer and Core Extensions</text>

  <!-- Node 1: Client -->
  <g transform="translate(30, 85)" filter="url(#shadow)">
    <rect width="130" height="190" rx="12" fill="url(#gradClient)"/>
    <text x="65" y="40" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">CLIENT</text>
    <rect x="20" y="55" width="90" height="2" fill="#93c5fd" opacity="0.6"/>
    <text x="65" y="85" fill="#eff6ff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Web Browsers</text>
    <text x="65" y="110" fill="#eff6ff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Mobile Apps</text>
    <text x="65" y="135" fill="#eff6ff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">REST APIs / curl</text>
    <rect x="15" y="155" width="100" height="22" rx="6" fill="#1e3a8a" opacity="0.7"/>
    <text x="65" y="170" fill="#93c5fd" font-size="9" text-anchor="middle" font-family="monospace">HTTP / JSON</text>
  </g>

  <!-- Arrow: Client -> Web Server -->
  <path d="M 160 180 L 195 180" stroke="#38bdf8" stroke-width="2.5" marker-end="url(#arrow)" fill="none"/>

  <!-- Node 2: Web Server -->
  <g transform="translate(200, 85)" filter="url(#shadow)">
    <rect width="130" height="190" rx="12" fill="url(#gradServer)"/>
    <text x="65" y="40" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">REVERSE PROXY</text>
    <rect x="20" y="55" width="90" height="2" fill="#a5f3fc" opacity="0.6"/>
    <text x="65" y="85" fill="#ecfeff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Nginx / Traefik</text>
    <text x="65" y="110" fill="#ecfeff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">SSL Termination</text>
    <text x="65" y="135" fill="#ecfeff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Static Asset Cache</text>
    <rect x="15" y="155" width="100" height="22" rx="6" fill="#164e63" opacity="0.7"/>
    <text x="65" y="170" fill="#a5f3fc" font-size="9" text-anchor="middle" font-family="monospace">Port 80 / 443</text>
  </g>

  <!-- Arrow: Web Server -> WSGI Server -->
  <path d="M 330 180 L 365 180" stroke="#38bdf8" stroke-width="2.5" marker-end="url(#arrow)" fill="none"/>

  <!-- Node 3: WSGI Server -->
  <g transform="translate(370, 85)" filter="url(#shadow)">
    <rect width="130" height="190" rx="12" fill="url(#gradWsgi)"/>
    <text x="65" y="40" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">WSGI SERVER</text>
    <rect x="20" y="55" width="90" height="2" fill="#ddd6fe" opacity="0.6"/>
    <text x="65" y="85" fill="#f5f3ff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Gunicorn / uWSGI</text>
    <text x="65" y="110" fill="#f5f3ff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Process Manager</text>
    <text x="65" y="135" fill="#f5f3ff" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Worker Concurrency</text>
    <rect x="15" y="155" width="100" height="22" rx="6" fill="#4c1d95" opacity="0.7"/>
    <text x="65" y="170" fill="#ddd6fe" font-size="9" text-anchor="middle" font-family="monospace">app(environ, start)</text>
  </g>

  <!-- Arrow: WSGI Server -> Flask Core -->
  <path d="M 500 180 L 535 180" stroke="#34d399" stroke-width="2.5" marker-end="url(#arrowGreen)" fill="none"/>

  <!-- Node 4: Flask Core Application -->
  <g transform="translate(540, 85)" filter="url(#shadow)">
    <rect width="160" height="190" rx="12" fill="url(#gradCore)"/>
    <text x="80" y="36" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">FLASK APPLICATION</text>
    <rect x="20" y="48" width="120" height="2" fill="#a7f3d0" opacity="0.6"/>
    <text x="80" y="75" fill="#ecfdf5" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Flask(__name__)</text>
    <text x="80" y="98" fill="#ecfdf5" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Routing &amp; Endpoints</text>
    <text x="80" y="121" fill="#ecfdf5" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Request / App Context</text>
    <text x="80" y="144" fill="#ecfdf5" font-size="11" text-anchor="middle" font-family="system-ui, sans-serif">Lifecycle Hooks</text>
    <rect x="15" y="155" width="130" height="22" rx="6" fill="#064e3b" opacity="0.7"/>
    <text x="80" y="170" fill="#a7f3d0" font-size="9" text-anchor="middle" font-family="monospace">Werkzeug + Jinja2</text>
  </g>

  <!-- Arrow: Flask Core -> Extensions -->
  <path d="M 700 180 L 735 180" stroke="#34d399" stroke-width="2.5" marker-end="url(#arrowGreen)" fill="none"/>

  <!-- Node 5: Extensions Ecosystem -->
  <g transform="translate(740, 85)" filter="url(#shadow)">
    <rect width="130" height="190" rx="12" fill="url(#gradExt)"/>
    <text x="65" y="40" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">EXTENSIONS</text>
    <rect x="20" y="55" width="90" height="2" fill="#fde68a" opacity="0.6"/>
    <text x="65" y="85" fill="#fffbeb" font-size="10.5" text-anchor="middle" font-family="system-ui, sans-serif">Flask-SQLAlchemy</text>
    <text x="65" y="108" fill="#fffbeb" font-size="10.5" text-anchor="middle" font-family="system-ui, sans-serif">Flask-Login / JWT</text>
    <text x="65" y="131" fill="#fffbeb" font-size="10.5" text-anchor="middle" font-family="system-ui, sans-serif">Flask-WTF / CSRF</text>
    <text x="65" y="154" fill="#fffbeb" font-size="10.5" text-anchor="middle" font-family="system-ui, sans-serif">Flask-Migrate</text>
    <rect x="15" y="165" width="100" height="18" rx="6" fill="#78350f" opacity="0.7"/>
    <text x="65" y="178" fill="#fde68a" font-size="8.5" text-anchor="middle" font-family="monospace">Modular Plugins</text>
  </g>
</svg>
'''

def get_diagram_2_contexts():
    """Diagram 2: Application Context vs Request Context"""
    return '''
<svg viewBox="0 0 900 280" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <linearGradient id="gradAppContext" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="gradBoxApp" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3b82f6"/>
      <stop offset="100%" stop-color="#1d4ed8"/>
    </linearGradient>
    <linearGradient id="gradBoxReq" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#10b981"/>
      <stop offset="100%" stop-color="#047857"/>
    </linearGradient>
  </defs>

  <rect width="900" height="280" rx="16" fill="#090d16" stroke="#1e293b" stroke-width="2"/>
  
  <text x="30" y="38" fill="#f8fafc" font-size="16" font-weight="700" font-family="system-ui, sans-serif">FLASK CONTEXT STACK: APPLICATION CONTEXT VS REQUEST CONTEXT</text>
  <text x="30" y="58" fill="#64748b" font-size="12" font-family="system-ui, sans-serif">Two distinct thread-local proxy levels manage application state and incoming request data</text>

  <!-- Application Context Container -->
  <g transform="translate(30, 80)">
    <rect width="405" height="175" rx="12" fill="#111827" stroke="#3b82f6" stroke-width="1.5" stroke-dasharray="4 2"/>
    <rect x="0" y="0" width="405" height="35" rx="12" fill="url(#gradBoxApp)"/>
    <text x="202" y="24" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">APPLICATION CONTEXT (AppContext)</text>

    <!-- current_app card -->
    <rect x="15" y="48" width="180" height="75" rx="8" fill="#1f2937" stroke="#374151" stroke-width="1"/>
    <text x="25" y="70" fill="#60a5fa" font-size="13" font-weight="700" font-family="monospace">current_app</text>
    <text x="25" y="90" fill="#9ca3af" font-size="10.5" font-family="system-ui, sans-serif">Active Flask instance</text>
    <text x="25" y="108" fill="#cbd5e1" font-size="10" font-family="monospace">app.config, extensions</text>

    <!-- g card -->
    <rect x="210" y="48" width="180" height="75" rx="8" fill="#1f2937" stroke="#374151" stroke-width="1"/>
    <text x="220" y="70" fill="#60a5fa" font-size="13" font-weight="700" font-family="monospace">g (Global Namespace)</text>
    <text x="220" y="90" fill="#9ca3af" font-size="10.5" font-family="system-ui, sans-serif">Request scratchpad</text>
    <text x="220" y="108" fill="#cbd5e1" font-size="10" font-family="monospace">g.user, g.db_session</text>

    <!-- App Context Lifecycle -->
    <rect x="15" y="132" width="375" height="30" rx="6" fill="#1e3a8a" opacity="0.4"/>
    <text x="202" y="152" fill="#93c5fd" font-size="10" text-anchor="middle" font-family="system-ui, sans-serif"><tspan font-weight="700">Lifetime:</tspan> Bound to thread during request or manual <tspan font-family="monospace">with app.app_context():</tspan></text>
  </g>

  <!-- Request Context Container -->
  <g transform="translate(465, 80)">
    <rect width="405" height="175" rx="12" fill="#111827" stroke="#10b981" stroke-width="1.5" stroke-dasharray="4 2"/>
    <rect x="0" y="0" width="405" height="35" rx="12" fill="url(#gradBoxReq)"/>
    <text x="202" y="24" fill="#ffffff" font-size="13" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">REQUEST CONTEXT (RequestContext)</text>

    <!-- request card -->
    <rect x="15" y="48" width="180" height="75" rx="8" fill="#1f2937" stroke="#374151" stroke-width="1"/>
    <text x="25" y="70" fill="#34d399" font-size="13" font-weight="700" font-family="monospace">request</text>
    <text x="25" y="90" fill="#9ca3af" font-size="10.5" font-family="system-ui, sans-serif">Current HTTP request</text>
    <text x="25" y="108" fill="#cbd5e1" font-size="10" font-family="monospace">.args, .form, .json, .files</text>

    <!-- session card -->
    <rect x="210" y="48" width="180" height="75" rx="8" fill="#1f2937" stroke="#374151" stroke-width="1"/>
    <text x="220" y="70" fill="#34d399" font-size="13" font-weight="700" font-family="monospace">session</text>
    <text x="220" y="90" fill="#9ca3af" font-size="10.5" font-family="system-ui, sans-serif">Client / server state</text>
    <text x="220" y="108" fill="#cbd5e1" font-size="10" font-family="monospace">Signed secure cookies</text>

    <!-- Request Context Lifecycle -->
    <rect x="15" y="132" width="375" height="30" rx="6" fill="#064e3b" opacity="0.4"/>
    <text x="202" y="152" fill="#6ee7b7" font-size="10" text-anchor="middle" font-family="system-ui, sans-serif"><tspan font-weight="700">Lifetime:</tspan> Active during HTTP request, teardown occurs after response delivery</text>
  </g>
</svg>
'''

def get_diagram_3_blueprints():
    """Diagram 3: Blueprint Modular Architecture"""
    return '''
<svg viewBox="0 0 900 290" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <linearGradient id="gradBpCore" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#4f46e5"/>
      <stop offset="100%" stop-color="#3730a3"/>
    </linearGradient>
    <marker id="bpArrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#818cf8"/>
    </marker>
  </defs>

  <rect width="900" height="290" rx="16" fill="#0f172a" stroke="#1e293b" stroke-width="2"/>
  
  <text x="30" y="38" fill="#f8fafc" font-size="16" font-weight="700" font-family="system-ui, sans-serif">MODULAR BLUEPRINT ARCHITECTURE &amp; APPLICATION FACTORY</text>
  <text x="30" y="58" fill="#64748b" font-size="12" font-family="system-ui, sans-serif">Decoupled components registered into a unified Application Instance via create_app()</text>

  <!-- Central Factory Box -->
  <g transform="translate(30, 85)">
    <rect width="240" height="175" rx="12" fill="url(#gradBpCore)"/>
    <text x="120" y="35" fill="#ffffff" font-size="14" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">APPLICATION FACTORY</text>
    <rect x="25" y="48" width="190" height="2" fill="#c7d2fe" opacity="0.6"/>
    <text x="120" y="75" fill="#e0e7ff" font-size="11" text-anchor="middle" font-family="monospace">def create_app(config):</text>
    <text x="120" y="98" fill="#c7d2fe" font-size="10.5" text-anchor="middle" font-family="system-ui, sans-serif">app = Flask(__name__)</text>
    <text x="120" y="118" fill="#c7d2fe" font-size="10.5" text-anchor="middle" font-family="system-ui, sans-serif">init_extensions(app)</text>
    <text x="120" y="138" fill="#c7d2fe" font-size="10.5" text-anchor="middle" font-family="system-ui, sans-serif">register_blueprints(app)</text>
    <rect x="20" y="150" width="200" height="16" rx="4" fill="#1e1b4b" opacity="0.6"/>
    <text x="120" y="162" fill="#a5b4fc" font-size="9" text-anchor="middle" font-family="monospace">return app</text>
  </g>

  <!-- Connecting Lines -->
  <path d="M 270 120 L 320 100" stroke="#818cf8" stroke-width="2" marker-end="url(#bpArrow)" fill="none"/>
  <path d="M 270 145 L 320 145" stroke="#818cf8" stroke-width="2" marker-end="url(#bpArrow)" fill="none"/>
  <path d="M 270 170 L 320 190" stroke="#818cf8" stroke-width="2" marker-end="url(#bpArrow)" fill="none"/>
  <path d="M 270 195 L 320 235" stroke="#818cf8" stroke-width="2" marker-end="url(#bpArrow)" fill="none"/>

  <!-- Blueprint Cards -->
  <!-- BP 1: Auth -->
  <g transform="translate(330, 80)">
    <rect width="255" height="40" rx="8" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
    <text x="15" y="25" fill="#60a5fa" font-size="12" font-weight="700" font-family="monospace">auth_bp</text>
    <text x="85" y="25" fill="#94a3b8" font-size="10.5" font-family="monospace">prefix='/auth'</text>
    <text x="190" y="25" fill="#cbd5e1" font-size="10" font-family="system-ui, sans-serif">login, register</text>
  </g>

  <!-- BP 2: API v1 -->
  <g transform="translate(330, 126)">
    <rect width="255" height="40" rx="8" fill="#1e293b" stroke="#10b981" stroke-width="1.5"/>
    <text x="15" y="25" fill="#34d399" font-size="12" font-weight="700" font-family="monospace">api_v1_bp</text>
    <text x="100" y="25" fill="#94a3b8" font-size="10.5" font-family="monospace">prefix='/api/v1'</text>
    <text x="210" y="25" fill="#cbd5e1" font-size="10" font-family="system-ui, sans-serif">REST endpoints</text>
  </g>

  <!-- BP 3: Dashboard / UI -->
  <g transform="translate(330, 172)">
    <rect width="255" height="40" rx="8" fill="#1e293b" stroke="#f59e0b" stroke-width="1.5"/>
    <text x="15" y="25" fill="#fbbf24" font-size="12" font-weight="700" font-family="monospace">main_bp</text>
    <text x="85" y="25" fill="#94a3b8" font-size="10.5" font-family="monospace">prefix='/'</text>
    <text x="180" y="25" fill="#cbd5e1" font-size="10" font-family="system-ui, sans-serif">templates &amp; views</text>
  </g>

  <!-- BP 4: Admin Panel -->
  <g transform="translate(330, 218)">
    <rect width="255" height="40" rx="8" fill="#1e293b" stroke="#f43f5e" stroke-width="1.5"/>
    <text x="15" y="25" fill="#fb7185" font-size="12" font-weight="700" font-family="monospace">admin_bp</text>
    <text x="95" y="25" fill="#94a3b8" font-size="10.5" font-family="monospace">prefix='/admin'</text>
    <text x="200" y="25" fill="#cbd5e1" font-size="10" font-family="system-ui, sans-serif">staff portal</text>
  </g>

  <!-- Real-world benefits panel -->
  <g transform="translate(605, 80)">
    <rect width="265" height="178" rx="12" fill="#111827" stroke="#334155" stroke-width="1"/>
    <text x="20" y="28" fill="#f8fafc" font-size="12" font-weight="700" font-family="system-ui, sans-serif">ENTERPRISE ADVANTAGES</text>
    <rect x="20" y="38" width="225" height="1" fill="#334155"/>
    
    <text x="20" y="60" fill="#38bdf8" font-size="11" font-weight="600" font-family="system-ui, sans-serif">• Zero Circular Imports:</text>
    <text x="32" y="78" fill="#94a3b8" font-size="10" font-family="system-ui, sans-serif">Models &amp; views imported safely.</text>
    
    <text x="20" y="100" fill="#34d399" font-size="11" font-weight="600" font-family="system-ui, sans-serif">• Isolated Configurations:</text>
    <text x="32" y="118" fill="#94a3b8" font-size="10" font-family="system-ui, sans-serif">Independent template/static roots.</text>
    
    <text x="20" y="140" fill="#fbbf24" font-size="11" font-weight="600" font-family="system-ui, sans-serif">• Effortless Testing:</text>
    <text x="32" y="158" fill="#94a3b8" font-size="10" font-family="system-ui, sans-serif">Instantiate test app with mock DB.</text>
  </g>
</svg>
'''

def get_diagram_4_lifecycle():
    """Diagram 4: Request-Response Lifecycle Flowchart"""
    return '''
<svg viewBox="0 0 900 300" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <marker id="lcArrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
    </marker>
  </defs>

  <rect width="900" height="300" rx="16" fill="#0b1120" stroke="#1e293b" stroke-width="2"/>
  
  <text x="30" y="36" fill="#f8fafc" font-size="16" font-weight="700" font-family="system-ui, sans-serif">THE REQUEST-RESPONSE LIFECYCLE FLOWCHART</text>
  <text x="30" y="56" fill="#64748b" font-size="12" font-family="system-ui, sans-serif">Sequence of execution hooks from socket receipt to final client delivery and teardown</text>

  <!-- Step 1: HTTP Request In -->
  <g transform="translate(30, 85)">
    <rect width="125" height="75" rx="8" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
    <text x="62" y="24" fill="#93c5fd" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">1. INCOMING</text>
    <text x="62" y="44" fill="#ffffff" font-size="11" font-weight="600" text-anchor="middle" font-family="system-ui, sans-serif">HTTP Request</text>
    <text x="62" y="62" fill="#94a3b8" font-size="9.5" text-anchor="middle" font-family="monospace">WSGI environ</text>
  </g>
  <path d="M 155 122 L 175 122" stroke="#38bdf8" stroke-width="2" marker-end="url(#lcArrow)" fill="none"/>

  <!-- Step 2: Push Contexts -->
  <g transform="translate(180, 85)">
    <rect width="125" height="75" rx="8" fill="#1e293b" stroke="#06b6d4" stroke-width="1.5"/>
    <text x="62" y="24" fill="#a5f3fc" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">2. PUSH CONTEXT</text>
    <text x="62" y="44" fill="#ffffff" font-size="11" font-weight="600" text-anchor="middle" font-family="system-ui, sans-serif">Context Stack</text>
    <text x="62" y="62" fill="#94a3b8" font-size="9.5" text-anchor="middle" font-family="monospace">AppContext + Req</text>
  </g>
  <path d="M 305 122 L 325 122" stroke="#38bdf8" stroke-width="2" marker-end="url(#lcArrow)" fill="none"/>

  <!-- Step 3: Before Request -->
  <g transform="translate(330, 85)">
    <rect width="130" height="75" rx="8" fill="#1e293b" stroke="#8b5cf6" stroke-width="1.5"/>
    <text x="65" y="24" fill="#ddd6fe" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">3. PRE-HOOKS</text>
    <text x="65" y="44" fill="#c4b5fd" font-size="10.5" font-weight="700" text-anchor="middle" font-family="monospace">@before_request</text>
    <text x="65" y="62" fill="#94a3b8" font-size="9.5" text-anchor="middle" font-family="system-ui, sans-serif">Auth / Session setup</text>
  </g>
  <path d="M 460 122 L 480 122" stroke="#38bdf8" stroke-width="2" marker-end="url(#lcArrow)" fill="none"/>

  <!-- Step 4: View Function Execution -->
  <g transform="translate(485, 85)">
    <rect width="135" height="75" rx="8" fill="#064e3b" stroke="#10b981" stroke-width="2"/>
    <text x="67" y="24" fill="#a7f3d0" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">4. VIEW HANDLER</text>
    <text x="67" y="44" fill="#ffffff" font-size="11" font-weight="700" text-anchor="middle" font-family="monospace">def my_view():</text>
    <text x="67" y="62" fill="#6ee7b7" font-size="9.5" text-anchor="middle" font-family="system-ui, sans-serif">Business Logic / DB</text>
  </g>
  <path d="M 620 122 L 640 122" stroke="#38bdf8" stroke-width="2" marker-end="url(#lcArrow)" fill="none"/>

  <!-- Step 5: After Request -->
  <g transform="translate(645, 85)">
    <rect width="125" height="75" rx="8" fill="#1e293b" stroke="#f59e0b" stroke-width="1.5"/>
    <text x="62" y="24" fill="#fde68a" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">5. POST-HOOKS</text>
    <text x="62" y="44" fill="#fde047" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">@after_request</text>
    <text x="62" y="62" fill="#94a3b8" font-size="9.5" text-anchor="middle" font-family="system-ui, sans-serif">Headers / Cookies</text>
  </g>
  <path d="M 770 122 L 790 122" stroke="#38bdf8" stroke-width="2" marker-end="url(#lcArrow)" fill="none"/>

  <!-- Step 6: HTTP Response Out -->
  <g transform="translate(795, 85)">
    <rect width="75" height="75" rx="8" fill="#1e293b" stroke="#22c55e" stroke-width="1.5"/>
    <text x="37" y="24" fill="#86efac" font-size="9" font-weight="700" text-anchor="middle" font-family="monospace">6. OUTPUT</text>
    <text x="37" y="44" fill="#ffffff" font-size="10" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">Response</text>
    <text x="37" y="62" fill="#86efac" font-size="9" text-anchor="middle" font-family="monospace">200 OK</text>
  </g>

  <!-- Lower Phase: Teardown Pipeline -->
  <path d="M 832 165 L 832 205 L 750 205" stroke="#ec4899" stroke-width="2" marker-end="url(#lcArrow)" fill="none"/>

  <g transform="translate(420, 180)">
    <rect width="320" height="95" rx="10" fill="#1e293b" stroke="#ec4899" stroke-width="1.5"/>
    <text x="20" y="26" fill="#f472b6" font-size="11" font-weight="700" font-family="monospace">7. TEARDOWN &amp; RESOURCE CLEANUP</text>
    <text x="20" y="48" fill="#cbd5e1" font-size="10" font-family="monospace">@app.teardown_request(exc)</text>
    <text x="20" y="66" fill="#cbd5e1" font-size="10" font-family="monospace">@app.teardown_appcontext(exc)</text>
    <text x="20" y="84" fill="#94a3b8" font-size="9.5" font-family="system-ui, sans-serif">Closes database sessions, rollbacks on error, releases pool.</text>
  </g>

  <!-- Error Boundary Banner -->
  <g transform="translate(30, 180)">
    <rect width="365" height="95" rx="10" fill="#1e293b" stroke="#ef4444" stroke-width="1.5"/>
    <text x="20" y="26" fill="#f87171" font-size="11" font-weight="700" font-family="monospace">EXCEPTION BOUNDARY (@errorhandler)</text>
    <text x="20" y="48" fill="#fca5a5" font-size="10" font-family="system-ui, sans-serif">If any exception is raised in steps 3, 4, or 5:</text>
    <text x="20" y="66" fill="#cbd5e1" font-size="10" font-family="monospace">@app.errorhandler(HTTPException / Exception)</text>
    <text x="20" y="84" fill="#94a3b8" font-size="9.5" font-family="system-ui, sans-serif">Intercepts error and generates structured JSON / HTML response.</text>
  </g>
</svg>
'''

def get_diagram_5_database():
    """Diagram 5: SQLAlchemy 2.0 ORM & Migrations"""
    return '''
<svg viewBox="0 0 900 280" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <marker id="dbArrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
    </marker>
  </defs>

  <rect width="900" height="280" rx="16" fill="#0f172a" stroke="#1e293b" stroke-width="2"/>
  
  <text x="30" y="36" fill="#f8fafc" font-size="16" font-weight="700" font-family="system-ui, sans-serif">FLASK-SQLALCHEMY 2.0 MODEL SCHEMA &amp; MIGRATION PIPELINE</text>
  <text x="30" y="56" fill="#64748b" font-size="12" font-family="system-ui, sans-serif">Declarative mapped models, relationships, and schema version control with Flask-Migrate</text>

  <!-- User Model Card -->
  <g transform="translate(30, 80)">
    <rect width="230" height="175" rx="10" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
    <rect x="0" y="0" width="230" height="30" rx="10" fill="#2563eb"/>
    <text x="115" y="20" fill="#ffffff" font-size="11.5" font-weight="700" text-anchor="middle" font-family="monospace">Model: User (1)</text>
    <text x="15" y="52" fill="#93c5fd" font-size="10.5" font-family="monospace">id: Mapped[int] (PK)</text>
    <text x="15" y="74" fill="#e2e8f0" font-size="10" font-family="monospace">username: Mapped[str]</text>
    <text x="15" y="96" fill="#e2e8f0" font-size="10" font-family="monospace">email: Mapped[str] (UQ)</text>
    <text x="15" y="118" fill="#e2e8f0" font-size="10" font-family="monospace">password_hash: Mapped[str]</text>
    <rect x="10" y="132" width="210" height="32" rx="6" fill="#0f172a"/>
    <text x="115" y="152" fill="#60a5fa" font-size="9.5" text-anchor="middle" font-family="monospace">posts: relationship("Post")</text>
  </g>

  <!-- Relation Arrow: 1 to Many -->
  <path d="M 260 167 L 315 167" stroke="#38bdf8" stroke-width="2" marker-end="url(#dbArrow)" fill="none"/>
  <text x="287" y="155" fill="#38bdf8" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">1 : N</text>

  <!-- Post Model Card -->
  <g transform="translate(320, 80)">
    <rect width="230" height="175" rx="10" fill="#1e293b" stroke="#10b981" stroke-width="1.5"/>
    <rect x="0" y="0" width="230" height="30" rx="10" fill="#059669"/>
    <text x="115" y="20" fill="#ffffff" font-size="11.5" font-weight="700" text-anchor="middle" font-family="monospace">Model: Post (N)</text>
    <text x="15" y="52" fill="#6ee7b7" font-size="10.5" font-family="monospace">id: Mapped[int] (PK)</text>
    <text x="15" y="74" fill="#e2e8f0" font-size="10" font-family="monospace">title: Mapped[str]</text>
    <text x="15" y="96" fill="#e2e8f0" font-size="10" font-family="monospace">content: Mapped[str]</text>
    <text x="15" y="118" fill="#fcd34d" font-size="10" font-family="monospace">author_id: FK(user.id)</text>
    <rect x="10" y="132" width="210" height="32" rx="6" fill="#0f172a"/>
    <text x="115" y="152" fill="#34d399" font-size="9.5" text-anchor="middle" font-family="monospace">author: relationship("User")</text>
  </g>

  <!-- Migrations Lifecycle Pipeline Box -->
  <g transform="translate(580, 80)">
    <rect width="290" height="175" rx="10" fill="#111827" stroke="#f59e0b" stroke-width="1.5"/>
    <rect x="0" y="0" width="290" height="30" rx="10" fill="#d97706"/>
    <text x="145" y="20" fill="#ffffff" font-size="11.5" font-weight="700" text-anchor="middle" font-family="monospace">FLASK-MIGRATE (ALEMBIC)</text>
    
    <g transform="translate(15, 45)">
      <rect width="260" height="30" rx="6" fill="#1e293b"/>
      <text x="12" y="20" fill="#fbbf24" font-size="10" font-family="monospace">$ flask db init</text>
      <text x="170" y="20" fill="#94a3b8" font-size="9" font-family="system-ui, sans-serif">Create repo</text>
    </g>

    <g transform="translate(15, 83)">
      <rect width="260" height="30" rx="6" fill="#1e293b"/>
      <text x="12" y="20" fill="#fbbf24" font-size="10" font-family="monospace">$ flask db migrate -m "..."</text>
      <text x="210" y="20" fill="#94a3b8" font-size="9" font-family="system-ui, sans-serif">Diff</text>
    </g>

    <g transform="translate(15, 121)">
      <rect width="260" height="30" rx="6" fill="#1e293b"/>
      <text x="12" y="20" fill="#34d399" font-size="10" font-family="monospace">$ flask db upgrade</text>
      <text x="180" y="20" fill="#94a3b8" font-size="9" font-family="system-ui, sans-serif">Apply to DB</text>
    </g>
  </g>
</svg>
'''

def get_diagram_6_auth():
    """Diagram 6: Authentication & Session Security Flow"""
    return '''
<svg viewBox="0 0 900 280" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <marker id="authArrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
    </marker>
  </defs>

  <rect width="900" height="280" rx="16" fill="#0f172a" stroke="#1e293b" stroke-width="2"/>
  
  <text x="30" y="36" fill="#f8fafc" font-size="16" font-weight="700" font-family="system-ui, sans-serif">USER AUTHENTICATION &amp; SESSION STATE FLOW</text>
  <text x="30" y="56" fill="#64748b" font-size="12" font-family="system-ui, sans-serif">Flask-Login session cookie issuance, password hashing verification, and route protection</text>

  <!-- 1. Client Credentials -->
  <g transform="translate(30, 80)">
    <rect width="180" height="175" rx="10" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
    <text x="90" y="26" fill="#93c5fd" font-size="11" font-weight="700" text-anchor="middle" font-family="monospace">1. LOGIN REQUEST</text>
    <rect x="15" y="36" width="150" height="1" fill="#374151"/>
    <text x="15" y="60" fill="#ffffff" font-size="10.5" font-family="monospace">POST /login</text>
    <text x="15" y="80" fill="#94a3b8" font-size="9.5" font-family="system-ui, sans-serif">Payload Form/JSON:</text>
    <text x="15" y="100" fill="#cbd5e1" font-size="9.5" font-family="monospace">username: "alice"</text>
    <text x="15" y="120" fill="#cbd5e1" font-size="9.5" font-family="monospace">password: "Secret123"</text>
    <rect x="15" y="135" width="150" height="26" rx="4" fill="#0f172a"/>
    <text x="90" y="152" fill="#60a5fa" font-size="9" text-anchor="middle" font-family="system-ui, sans-serif">Plaintext over HTTPS</text>
  </g>
  <path d="M 210 167 L 245 167" stroke="#38bdf8" stroke-width="2" marker-end="url(#authArrow)" fill="none"/>

  <!-- 2. Password Check -->
  <g transform="translate(250, 80)">
    <rect width="185" height="175" rx="10" fill="#1e293b" stroke="#8b5cf6" stroke-width="1.5"/>
    <text x="92" y="26" fill="#c4b5fd" font-size="11" font-weight="700" text-anchor="middle" font-family="monospace">2. VERIFY HASH</text>
    <rect x="15" y="36" width="155" height="1" fill="#374151"/>
    <text x="15" y="58" fill="#ddd6fe" font-size="9.5" font-family="monospace">werkzeug.security</text>
    <text x="15" y="80" fill="#cbd5e1" font-size="9" font-family="monospace">check_password_hash(</text>
    <text x="25" y="98" fill="#a78bfa" font-size="9" font-family="monospace">user.pw_hash, pw)</text>
    <rect x="15" y="115" width="155" height="46" rx="4" fill="#1e1b4b"/>
    <text x="92" y="133" fill="#34d399" font-size="10" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">MATCH: login_user()</text>
    <text x="92" y="151" fill="#f87171" font-size="9" text-anchor="middle" font-family="system-ui, sans-serif">FAIL: abort(401)</text>
  </g>
  <path d="M 435 167 L 470 167" stroke="#38bdf8" stroke-width="2" marker-end="url(#authArrow)" fill="none"/>

  <!-- 3. Signed Session Cookie -->
  <g transform="translate(475, 80)">
    <rect width="185" height="175" rx="10" fill="#1e293b" stroke="#10b981" stroke-width="1.5"/>
    <text x="92" y="26" fill="#6ee7b7" font-size="11" font-weight="700" text-anchor="middle" font-family="monospace">3. COOKIE ISSUED</text>
    <rect x="15" y="36" width="155" height="1" fill="#374151"/>
    <text x="15" y="58" fill="#ffffff" font-size="9.5" font-family="monospace">Set-Cookie: session=...</text>
    <text x="15" y="80" fill="#94a3b8" font-size="9.5" font-family="system-ui, sans-serif">Security flags enabled:</text>
    <text x="15" y="100" fill="#a7f3d0" font-size="9" font-family="monospace">• HttpOnly: True</text>
    <text x="15" y="118" fill="#a7f3d0" font-size="9" font-family="monospace">• Secure: True</text>
    <text x="15" y="136" fill="#a7f3d0" font-size="9" font-family="monospace">• SameSite: 'Lax'</text>
    <text x="15" y="152" fill="#6ee7b7" font-size="8.5" font-family="system-ui, sans-serif">Signed by SECRET_KEY</text>
  </g>
  <path d="M 660 167 L 695 167" stroke="#38bdf8" stroke-width="2" marker-end="url(#authArrow)" fill="none"/>

  <!-- 4. Protected Route Request -->
  <g transform="translate(700, 80)">
    <rect width="170" height="175" rx="10" fill="#1e293b" stroke="#f59e0b" stroke-width="1.5"/>
    <text x="85" y="26" fill="#fde68a" font-size="11" font-weight="700" text-anchor="middle" font-family="monospace">4. ACCESS VIEW</text>
    <rect x="15" y="36" width="140" height="1" fill="#374151"/>
    <text x="15" y="58" fill="#fde047" font-size="9.5" font-family="monospace">@login_required</text>
    <text x="15" y="78" fill="#ffffff" font-size="9.5" font-family="monospace">def dashboard():</text>
    <text x="15" y="100" fill="#cbd5e1" font-size="9" font-family="monospace">u = current_user</text>
    <rect x="15" y="115" width="140" height="46" rx="4" fill="#0f172a"/>
    <text x="85" y="133" fill="#38bdf8" font-size="9" text-anchor="middle" font-family="monospace">user_loader(id)</text>
    <text x="85" y="151" fill="#94a3b8" font-size="8.5" text-anchor="middle" font-family="system-ui, sans-serif">Hydrates user entity</text>
  </g>
</svg>
'''

def get_diagram_7_production():
    """Diagram 7: Production Deployment Topology"""
    return '''
<svg viewBox="0 0 900 280" xmlns="http://www.w3.org/2000/svg" class="diagram-svg">
  <defs>
    <marker id="prodArrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
    </marker>
  </defs>

  <rect width="900" height="280" rx="16" fill="#0a0f1d" stroke="#1e293b" stroke-width="2"/>
  
  <text x="30" y="36" fill="#f8fafc" font-size="16" font-weight="700" font-family="system-ui, sans-serif">ENTERPRISE PRODUCTION DEPLOYMENT TOPOLOGY</text>
  <text x="30" y="56" fill="#64748b" font-size="12" font-family="system-ui, sans-serif">Internet Traffic -> Nginx Reverse Proxy -> Gunicorn Master &amp; Workers -> PostgreSQL &amp; Redis</text>

  <!-- 1. Internet Clients -->
  <g transform="translate(30, 80)">
    <rect width="130" height="175" rx="10" fill="#1e293b" stroke="#3b82f6" stroke-width="1.5"/>
    <text x="65" y="30" fill="#93c5fd" font-size="11.5" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">CLIENTS</text>
    <rect x="15" y="42" width="100" height="1" fill="#374151"/>
    <text x="65" y="70" fill="#ffffff" font-size="10" text-anchor="middle" font-family="system-ui, sans-serif">Web Browsers</text>
    <text x="65" y="92" fill="#ffffff" font-size="10" text-anchor="middle" font-family="system-ui, sans-serif">Mobile Apps</text>
    <text x="65" y="114" fill="#ffffff" font-size="10" text-anchor="middle" font-family="system-ui, sans-serif">API Consumers</text>
    <rect x="12" y="132" width="106" height="26" rx="4" fill="#0f172a"/>
    <text x="65" y="149" fill="#60a5fa" font-size="9" text-anchor="middle" font-family="monospace">HTTPS (443)</text>
  </g>
  <path d="M 160 167 L 195 167" stroke="#38bdf8" stroke-width="2" marker-end="url(#prodArrow)" fill="none"/>

  <!-- 2. Nginx Reverse Proxy -->
  <g transform="translate(200, 80)">
    <rect width="165" height="175" rx="10" fill="#1e293b" stroke="#06b6d4" stroke-width="1.5"/>
    <text x="82" y="30" fill="#a5f3fc" font-size="11.5" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">NGINX REVERSE PROXY</text>
    <rect x="15" y="42" width="135" height="1" fill="#374151"/>
    <text x="15" y="65" fill="#e0f2fe" font-size="9.5" font-family="system-ui, sans-serif">• SSL / TLS Termination</text>
    <text x="15" y="85" fill="#e0f2fe" font-size="9.5" font-family="system-ui, sans-serif">• Static Assets (/static/)</text>
    <text x="15" y="105" fill="#e0f2fe" font-size="9.5" font-family="system-ui, sans-serif">• Rate Limiting (DDoS)</text>
    <text x="15" y="125" fill="#e0f2fe" font-size="9.5" font-family="system-ui, sans-serif">• Gzip / Brotli compression</text>
    <rect x="12" y="136" width="141" height="24" rx="4" fill="#0f172a"/>
    <text x="82" y="152" fill="#38bdf8" font-size="8.5" text-anchor="middle" font-family="monospace">proxy_pass unix:/tmp/app.sock</text>
  </g>
  <path d="M 365 167 L 400 167" stroke="#38bdf8" stroke-width="2" marker-end="url(#prodArrow)" fill="none"/>

  <!-- 3. Gunicorn WSGI Workers -->
  <g transform="translate(405, 80)">
    <rect width="230" height="175" rx="10" fill="#1e293b" stroke="#8b5cf6" stroke-width="1.5"/>
    <text x="115" y="28" fill="#c4b5fd" font-size="11.5" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">GUNICORN (WSGI SERVER)</text>
    <rect x="15" y="38" width="200" height="1" fill="#374151"/>
    
    <!-- Worker Boxes -->
    <rect x="15" y="48" width="95" height="40" rx="6" fill="#2e1065" stroke="#7c3aed" stroke-width="1"/>
    <text x="62" y="66" fill="#ddd6fe" font-size="9" font-weight="700" text-anchor="middle" font-family="monospace">Worker 1</text>
    <text x="62" y="80" fill="#a78bfa" font-size="8" text-anchor="middle" font-family="system-ui, sans-serif">Flask App</text>

    <rect x="120" y="48" width="95" height="40" rx="6" fill="#2e1065" stroke="#7c3aed" stroke-width="1"/>
    <text x="167" y="66" fill="#ddd6fe" font-size="9" font-weight="700" text-anchor="middle" font-family="monospace">Worker 2</text>
    <text x="167" y="80" fill="#a78bfa" font-size="8" text-anchor="middle" font-family="system-ui, sans-serif">Flask App</text>

    <rect x="15" y="96" width="95" height="40" rx="6" fill="#2e1065" stroke="#7c3aed" stroke-width="1"/>
    <text x="62" y="114" fill="#ddd6fe" font-size="9" font-weight="700" text-anchor="middle" font-family="monospace">Worker 3</text>
    <text x="62" y="128" fill="#a78bfa" font-size="8" text-anchor="middle" font-family="system-ui, sans-serif">Flask App</text>

    <rect x="120" y="96" width="95" height="40" rx="6" fill="#2e1065" stroke="#7c3aed" stroke-width="1"/>
    <text x="167" y="114" fill="#ddd6fe" font-size="9" font-weight="700" text-anchor="middle" font-family="monospace">Worker 4</text>
    <text x="167" y="128" fill="#a78bfa" font-size="8" text-anchor="middle" font-family="system-ui, sans-serif">Flask App</text>

    <rect x="15" y="142" width="200" height="22" rx="4" fill="#0f172a"/>
    <text x="115" y="157" fill="#c4b5fd" font-size="8.5" text-anchor="middle" font-family="monospace">workers = (2 * CPU_CORES) + 1</text>
  </g>
  <path d="M 635 167 L 670 167" stroke="#38bdf8" stroke-width="2" marker-end="url(#prodArrow)" fill="none"/>

  <!-- 4. Persistence & Cache -->
  <g transform="translate(675, 80)">
    <rect width="195" height="175" rx="10" fill="#1e293b" stroke="#10b981" stroke-width="1.5"/>
    <text x="97" y="28" fill="#6ee7b7" font-size="11.5" font-weight="700" text-anchor="middle" font-family="system-ui, sans-serif">DATA &amp; CACHE LAYER</text>
    <rect x="15" y="38" width="165" height="1" fill="#374151"/>

    <!-- DB Box -->
    <rect x="15" y="48" width="165" height="48" rx="6" fill="#064e3b" stroke="#059669" stroke-width="1"/>
    <text x="97" y="68" fill="#a7f3d0" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">PostgreSQL DB</text>
    <text x="97" y="84" fill="#d1fae5" font-size="8.5" text-anchor="middle" font-family="system-ui, sans-serif">SQLAlchemy Connection Pool</text>

    <!-- Redis Box -->
    <rect x="15" y="104" width="165" height="48" rx="6" fill="#881337" stroke="#e11d48" stroke-width="1"/>
    <text x="97" y="124" fill="#fecdd3" font-size="10" font-weight="700" text-anchor="middle" font-family="monospace">Redis / Celery</text>
    <text x="97" y="140" fill="#ffe4e6" font-size="8.5" text-anchor="middle" font-family="system-ui, sans-serif">Session Store &amp; Task Queue</text>
  </g>
</svg>
'''
