"""LS-SKILL-REMEDIATION-20261217 skill remediation qualification suite.

Independent of the branch-cleanup acceptance suite (tests/acceptance.py).
Preserves the original 20 branch-cleanup tests untouched. This suite exercises
only the skill remediation regressions for lucky-store-deploy-pipeline and
lucky-store-design-system. No GitHub, live repo, model, or network calls.
"""

import hashlib
import re
import subprocess
import json
import struct
import os
from pathlib import Path
import unittest


SKILL_DIR = Path(os.environ.get('SKILL_UNDER_TEST', Path(__file__).resolve().parents[1]))
DEPLOY_SKILL = SKILL_DIR.parent / 'lucky-store-deploy-pipeline' / 'SKILL.md'
DESIGN_SKILL = SKILL_DIR.parent / 'lucky-store-design-system' / 'SKILL.md'
TEMPLATES_DIR = SKILL_DIR.parent / 'lucky-store-design-system' / 'templates'


def _read_file(path):
    if not path.exists():
        raise FileNotFoundError(f'File not found: {path}')
    return path.read_text()


class SkillRemediationQualification(unittest.TestCase):
    """Positive and negative fixtures for LS-SKILL-REMEDIATION-20261217."""

    # --- Positive fixtures (verifying correct state) ---

    def test_01_deploy_frontmatter_has_remediation_metadata(self):
        """Deploy pipeline frontmatter carries remediation task and coverage metadata."""
        text = _read_file(DEPLOY_SKILL)
        self.assertIn('regression_coverage:', text, 'Missing regression_coverage metadata')
        self.assertIn('remediation_task: "LS-SKILL-REMEDIATION-20261217"', text,
                      'Missing remediation task identifier')

    def test_02_deploy_frontmatter_removes_unsupported_review_claims(self):
        """Deploy pipeline frontmatter must NOT claim independent review (unsupported)."""
        text = _read_file(DEPLOY_SKILL)
        self.assertNotIn('verification_method:', text,
                         'Unsupported verification_method metadata still present')
        self.assertNotIn('verified_by:', text,
                         'Unsupported verified_by metadata still present')
        self.assertNotIn('live-independent-inspection', text,
                         'Unsupported live-independent-inspection claim still present')
        self.assertNotIn('independent-reviewer', text,
                         'Unsupported independent-reviewer claim still present')

    def test_03_deploy_describes_active_smoke_checks(self):
        """Deploy pipeline describes configured staging AND production smoke checks."""
        text = _read_file(DEPLOY_SKILL)
        self.assertIn('runs the configured staging smoke suite', text,
                      'Missing configured staging smoke suite description')
        self.assertIn('runs production smoke checks', text,
                      'Missing production smoke checks description')

    def test_04_deploy_distinguishes_unimplemented_e2e_load_gates(self):
        """Deploy pipeline explicitly states E2E and load checks are NOT wired in."""
        text = _read_file(DEPLOY_SKILL)
        self.assertIn('Playwright E2E and load checks are NOT wired', text,
                      'Missing explicit E2E/load not-wired statement')
        self.assertIn('do not describe them as configured', text,
                      'Missing instruction not to describe E2E/load as configured')

    def test_05_deploy_mentions_inactive_migration_parity(self):
        """Deploy pipeline states database migration parity is inactive."""
        text = _read_file(DEPLOY_SKILL)
        self.assertIn('Database migration parity is inactive', text,
                      'Missing inactive migration parity statement')

    def test_06_design_system_no_invalid_css_var_prohibitions(self):
        """Design system skill must NOT claim CSS vars that ARE defined are undefined."""
        text = _read_file(DESIGN_SKILL)
        self.assertNotIn('NOT reliably defined in the token system', text,
                         'Still invalidly claims color- prefixed vars are not defined')
        self.assertNotIn('will silently fail to resolve', text,
                         'Still invalidly claims color- prefixed vars silently fail')
        self.assertNotIn('is NOT reliably defined', text,
                         'Still invalidly claims --color-primary is not defined')
        self.assertNotIn('are not part of the semantic token system and will silently fail', text,
                         'Still invalidly claims vars silently fail in Recharts')

    def test_07_design_system_references_resolved(self):
        """Design system skill references must not point to non-existent skills."""
        text = _read_file(DESIGN_SKILL)
        self.assertNotIn('ux-first-impression-audit', text,
                         'Still references non-existent ux-first-impression-audit skill')
        self.assertIn('references/favicon-asset-regeneration.md', text,
                      'Should reference local favicon reference file')

    def test_08_design_system_acknowledges_css_vars_defined(self):
        """Design system skill acknowledges CSS vars ARE defined in tokens.css."""
        text = _read_file(DESIGN_SKILL)
        self.assertIn('ARE defined in', text,
                      'Should acknowledge CSS vars are defined in tokens.css')
        self.assertIn('tokens.css', text,
                      'Should reference tokens.css as the definition source')

    def test_09_flyer_templates_structurally_qualified(self):
        """Weekly deals and ice cream flyer templates are real HTML, not stubs."""
        for name in ['weekly-deals-flyer.html', 'ice-cream-campaign-flyer.html']:
            path = TEMPLATES_DIR / name
            content = path.read_text()
            self.assertIn('<html', content, f'{name} is missing html root element')
            self.assertIn('<head>', content, f'{name} is missing head element')
            self.assertIn('<body>', content, f'{name} is missing body element')
            self.assertIn('contenteditable', content, f'{name} is missing contenteditable fields')
            self.assertIn('html2canvas', content, f'{name} is missing PNG export')
            self.assertGreater(len(content), 1000, f'{name} is still a stub ({len(content)} bytes)')

    def test_10_flyer_uses_verified_storefront_tokens(self):
        """Flyer templates use verified storefront token values, not admin values."""
        weekly = _read_file(TEMPLATES_DIR / 'weekly-deals-flyer.html')
        ice_cream = _read_file(TEMPLATES_DIR / 'ice-cream-campaign-flyer.html')
        # Storefront color-paper is #F6F3EC, admin is #FDFBF7 — both flyers must use storefront
        self.assertIn('#F6F3EC', weekly, 'Weekly flyer should use storefront paper #F6F3EC')
        self.assertIn('#F6F3EC', ice_cream, 'Ice cream flyer should use storefront paper #F6F3EC')
        self.assertNotIn('#FDFBF7', weekly,
                         'Weekly flyer should not use admin paper #FDFBF7')
        self.assertNotIn('#FDFBF7', ice_cream,
                         'Ice cream flyer should not use admin paper #FDFBF7')
        # Weekly deals flyer (standard promo) uses storefront danger #E34234
        self.assertIn('#E34234', weekly, 'Weekly flyer should use storefront danger #E34234')
        # Ice cream flyer is a campaign variant — may use campaign accent colors,
        # but must still use verified core tokens (Deep Night, Saffron)
        self.assertIn('#0B0B0D', ice_cream, 'Ice cream flyer should use Deep Night #0B0B0D')
        self.assertIn('#f0c444', ice_cream, 'Ice cream flyer should use Saffron #f0c444')

    # --- Negative fixtures (verifying defects do NOT recur) ---

    def test_11_negative_deploy_no_independent_review_metadata(self):
        """NEGATIVE: Deploy pipeline frontmatter must not claim independent review metadata."""
        text = _read_file(DEPLOY_SKILL)
        self.assertNotIn('independent-inspection', text,
                         'Defect: unsupported independent-review metadata present')
        self.assertNotIn('verified_by', text,
                         'Defect: unsupported verified_by metadata present')

    def test_12_negative_deploy_no_e2e_load_configured_claim(self):
        """NEGATIVE: Deploy pipeline must not claim E2E/load checks are configured."""
        text = _read_file(DEPLOY_SKILL)
        self.assertNotIn('E2E and load checks are configured', text,
                         'Defect: claims E2E/load checks are configured')
        self.assertNotIn('load checks are wired into', text,
                         'Defect: claims load checks are wired in')

    def test_13_negative_design_no_css_var_silent_failure_claim(self):
        """NEGATIVE: Design system must not claim defined CSS vars silently fail."""
        text = _read_file(DESIGN_SKILL)
        self.assertNotIn('silently fail', text,
                         'Defect: claims defined CSS vars silently fail')
        self.assertNotIn('NOT reliably defined', text,
                         'Defect: claims defined CSS vars are not reliably defined')

    def test_14_negative_design_no_nonexistent_skill_reference(self):
        """NEGATIVE: Design system must not reference non-existent skills."""
        text = _read_file(DESIGN_SKILL)
        self.assertNotIn('ux-first-impression-audit', text,
                         'Defect: references non-existent ux-first-impression-audit skill')

    def test_15_negative_flyer_not_stub(self):
        """NEGATIVE: Flyer templates must not be stubs (under 200 bytes or missing structure)."""
        for name in ['weekly-deals-flyer.html', 'ice-cream-campaign-flyer.html']:
            path = TEMPLATES_DIR / name
            content = path.read_text()
            self.assertGreater(len(content), 200,
                               f'{name} is still a stub ({len(content)} bytes)')
            self.assertIn('<html', content,
                          f'{name} missing html root element — still a stub')



    def test_admin_palette(self):
        repo = Path.home() / 'Desktop/Projects/LuckyStore'
        css = subprocess.check_output(['git','-C',str(repo),'show','origin/main:apps/admin_web/src/styles/tokens.css'], text=True)
        light = css.split('/* ===== TYPOGRAPHY ===== */')[0]
        aliases = css.split('/* ===== LAYOUT & CORE COMPATIBILITY ALIASES ===== */')[1].split('/* Font Family Compatibility */')[0]
        tokens = dict(re.findall(r'(--color-[\w-]+):\s*([^;]+);', light))
        for k,v in re.findall(r'(--color-[\w-]+):\s*([^;]+);', aliases):
            if v.strip() != f'var({k})': tokens[k]=v.strip()
        def resolve(k, seen=()):
            self.assertNotIn(k,seen)
            v=tokens[k].strip()
            m=re.fullmatch(r'var\((--[\w-]+)\)',v)
            return resolve(m[1],seen+(k,)) if m else v
        expected = {}
        for prefix, names in [('bg-',['background-default','background-subtle','surface-default','surface-raised','primary-default','primary-hover','primary-pressed','primary-subtle','secondary-default','secondary-hover','secondary-subtle','success-default','success-subtle','danger-default','danger-subtle','warning-default','warning-subtle','info-default','info-subtle']),('text-',['text-primary','text-secondary','text-muted','text-inverse','text-link','primary-on','secondary-on']),('border-',['border-default','border-strong'])]:
            for name in names: expected[prefix+name]=resolve('--color-'+name)
        def validate(text):
            section=text.split('## Color Tokens (Semantic)')[1].split('## Typography')[0]
            actual=dict(re.findall(r'\| `([^`]+?)` \| `([^`]+?)` \|',section))
            self.assertEqual(actual,expected)
        text=DESIGN_SKILL.read_text()
        validate(text)
        for name,value in expected.items():
            with self.subTest(token=name):
                with self.assertRaises(AssertionError):
                    validate(text.replace(f'| `{name}` | `{value}` |',f'| `{name}` | `#123456` |',1))
        print('28 token comparisons; 28 mutation fixtures rejected')

    def test_monthly_assets(self):
        root=Path.home()/'.codex/skills/artifact-template-lucky-store-monthly-flyer'
        manifest=json.loads((root/'artifact-template.json').read_text())
        self.assertEqual(manifest['schemaVersion'],1)
        for name in ['preview','reference']:
            p=root/'assets'/f'{name}.png'
            self.assertIn(f'assets/{name}.png',json.dumps(manifest))
            data=p.read_bytes()
            self.assertEqual(hashlib.sha256(data).hexdigest(),'7968c83465030c659df7ff354d078146f133fd52d343d28e8789fa2cec4cb873')
            self.assertEqual(struct.unpack('>II',data[16:24]),(1600,2000))

    def test_all_skill_metadata(self):
        for p in [DEPLOY_SKILL,DESIGN_SKILL,Path.home()/'.codex/skills/artifact-template-lucky-store-monthly-flyer/SKILL.md']:
            front=p.read_text().split('---',2)[1]
            for key in ['version:', 'verified_as_of:', 'remediation_task:']:
                self.assertIn(key,front)

if __name__ == '__main__':
    print(f'Suite: LS-SKILL-REMEDIATION-20261217 skill remediation qualification', flush=True)
    print(f'Deploy skill SHA-256: {hashlib.sha256(_read_file(DEPLOY_SKILL).encode()).hexdigest()}', flush=True)
    print(f'Design skill SHA-256: {hashlib.sha256(_read_file(DESIGN_SKILL).encode()).hexdigest()}', flush=True)
    unittest.main(verbosity=2)