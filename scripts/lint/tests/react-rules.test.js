const { describe, test } = require('node:test');
const { RuleTester } = require('eslint');
const tseslint = require('typescript-eslint');
const { rules } = require('../plugin');

RuleTester.describe = describe;
RuleTester.it = test;
RuleTester.itOnly = test.only;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});
const tsx = (code, extra = {}) => ({ code, filename: '/app/src/components/User.tsx', ...extra });

tester.run('max-function-lines', rules['max-function-lines'], {
  valid: [
    tsx(`export const Input = forwardRef((props, ref) => {\n${'  const a = 1;\n'.repeat(60)}  return <input ref={ref} />;\n});`),
    tsx(`export function User() {\n${'  const a = 1;\n'.repeat(60)}  return <div />;\n}`),
    `function short() {\n${'  step();\n'.repeat(20)}}`,
  ],
  invalid: [
    { code: `function helper() {\n${'  step();\n'.repeat(35)}}`, errors: 1 },
    tsx(`export function User() {\n${'  const a = 1;\n'.repeat(110)}  return <div />;\n}`, { errors: 1 }),
    tsx(`export function format() {\n${'  step();\n'.repeat(35)}  return 1;\n}`, { errors: 1 }),
  ],
});

tester.run('no-empty-fragment-return', rules['no-empty-fragment-return'], {
  valid: [tsx('export function A() { return null; }'), tsx('export function A() { return <><b /></>; }')],
  invalid: [tsx('export function A() { if (x) return <></>; return <b />; }', { errors: 1 })],
});

tester.run('no-direct-storage', rules['no-direct-storage'], {
  valid: [
    tsx('export function A() { const opts = { localStorage: true }; return <b />; }'),tsx('export function A() { return <b />; }'), { code: "localStorage.getItem('k');", filename: '/app/src/services/storage.ts' }],
  invalid: [tsx("export function A() { const v = localStorage.getItem('k'); return <b>{v}</b>; }", { errors: 1 })],
});

tester.run('no-fetch-in-component', rules['no-fetch-in-component'], {
  valid: [
    tsx('export default async function Page() { const data = await fetch(url, { next: { revalidate: 60 } }); return <b>{data}</b>; }', { filename: '/app/app/page.tsx' }),
    tsx("export async function loader() { return fetch('/api'); }\nexport function Route() { return <b />; }"),tsx('export function A() { const { data } = useUsers(); return <b>{data}</b>; }'), { code: "fetch('/x');", filename: '/app/src/services/users.ts' }],
  invalid: [
    tsx("export function A() { const load = () => fetch('/x'); return <b onClick={load} />; }", { errors: 1 }),
    tsx("export function A() { axios.get('/x'); return <b />; }", { errors: 1 }),
  ],
});

tester.run('no-fetch-in-effect', rules['no-fetch-in-effect'], {
  valid: [
    "useEffect(() => { fetch('/log', { method: 'POST', keepalive: true }); }, []);","useEffect(() => { document.title = name; }, [name]);"],
  invalid: [
    { code: "useEffect(() => { fetch('/x').then(r => r.json()).then(setUser); }, []);", errors: 1 },
    { code: "React.useEffect(() => { void axios.get('/x'); }, []);", errors: 1 },
  ],
});

tester.run('effect-needs-cleanup', rules['effect-needs-cleanup'], {
  valid: [
    "useEffect(() => { if (watch('country') !== 'US') resetField('state'); });",
    "useEffect(() => { window.addEventListener('resize', onResize); return () => window.removeEventListener('resize', onResize); }, []);",
    "useEffect(() => { const id = setInterval(tick, 1000); return () => clearInterval(id); }, []);",
  ],
  invalid: [
    { code: "useEffect(() => { window.addEventListener('resize', onResize); }, []);", errors: 1 },
    { code: 'useEffect(() => { setInterval(tick, 1000); }, []);', errors: 1 },
    { code: 'useEffect(() => { onSnapshot(ref, update); }, []);', errors: 1 },
  ],
});

tester.run('no-derived-state-effect', rules['no-derived-state-effect'], {
  valid: [
    'const { setValue } = useForm();\nuseEffect(() => { setValue("total", price * qty); }, [price, qty]);',
    'const [params, setSearchParams] = useSearchParams();\nuseEffect(() => { setSearchParams({ q: query }); }, [query]);',
    "const [title, setTitle] = useState('');\nuseEffect(() => { setTitle(name); document.title = name; }, [name]);",
    'const [value, setValue] = useState(0);\nuseEffect(() => { setValue(compute()); }, []);',
    'useEffect(() => { setValue(await load(id)); }, [id]);',
    'useEffect(() => { setHandler(() => onSave(id)); }, [id]);',
    'const [handler, setHandler] = useState(null);\nuseEffect(() => { setHandler(() => onSave(id)); }, [id]);',
    'const [job, setJob] = useState(null);\nuseEffect(() => { setJob(schedule(() => save(id), id)); }, [id]);',
  ],
  invalid: [
    { code: 'const [fullName, setFullName] = useState("");\nuseEffect(() => { setFullName(first + " " + last); }, [first, last]);', errors: 1 },
    { code: 'const [items, setItems] = useState([]);\nuseEffect(() => { setItems(props.items); }, [props.items]);', errors: 1 },
    { code: 'const [value, setValue] = React.useState(0);\nuseEffect(() => { setValue(manipulate(propValue)); }, [propValue]);', errors: 1 },
    { code: 'const [total, setTotal] = useState(0);\nuseEffect(() => { setTotal(items.reduce((sum, item) => sum + item.price, 0)); }, [items]);', errors: 1 },
    { code: 'const [open, setOpen] = useState([]);\nuseEffect(() => { setOpen(orders.filter(order => order.open).map(order => order.id)); }, [orders]);', errors: 1 },
  ],
});

tester.run('no-inline-style', rules['no-inline-style'], {
  valid: [
    tsx('export const Row = ({ style }) => <div style={style} />;'),
    tsx("import { View } from 'react-native';\nexport const A = () => <View style={{ flex: 1 }} />;"),tsx('export const A = () => <b className={styles.a} />;'), tsx("export const A = () => <b style={{ '--progress': value }} />;")],
  invalid: [tsx('export const A = () => <b style={{ marginTop: 8 }} />;', { errors: 1 })],
});

tester.run('no-onclick-navigation', rules['no-onclick-navigation'], {
  valid: [
    tsx('export const A = () => <button onClick={() => navigate(-1)}>Back</button>;'),
    tsx("export const A = () => <button onClick={async () => { await logout(); router.replace('/login'); }}>Log out</button>;"),tsx("export const A = () => <Link to='/projects'>Go</Link>;"), tsx('export const A = () => <button onClick={() => save()}>Save</button>;')],
  invalid: [
    tsx("export const A = () => <div onClick={() => navigate('/projects')}>Go</div>;", { errors: 1 }),
    tsx("export const A = () => <button onClick={() => router.push('/x')}>Go</button>;", { errors: 1 }),
  ],
});

tester.run('single-component-per-file', rules['single-component-per-file'], {
  valid: [
    tsx('export function Card() { return <div />; }\nexport function CardHeader() { return <h2 />; }'),tsx('export function A() { return <b />; }\nfunction Row() { return <i />; }')],
  invalid: [tsx('export function A() { return <b />; }\nexport const B = () => <i />;', { errors: 1 })],
});

tester.run('layer-boundaries', rules['layer-boundaries'], {
  valid: [
    { code: "import type { User } from '../../services/users';", filename: '/app/src/components/UserList.tsx' },
    { code: "import { useGetPostsQuery } from '@/services/posts';", filename: '/app/src/components/Posts.tsx' },
    { code: "import { getUsers } from '@/services/users';", filename: '/app/src/pages/index.tsx' },
    { code: "import { userService } from '../services/user';", filename: '/app/src/controllers/user.controller.ts' },
    { code: "import { fetchUsers } from '../services/users';", filename: '/app/src/hooks/useUsers.ts' },
    { code: "import { getUser } from '@/services/user';", filename: '/app/app/users/page.tsx' },
  ],
  invalid: [
    { code: "import { userRepository } from '../repositories/user';", filename: '/app/src/controllers/user.controller.ts', errors: 1 },
    { code: "import { PrismaClient } from '@prisma/client';", filename: '/app/src/routes/users.ts', errors: 1 },
    { code: "import { fetchUsers } from '../../services/users';", filename: '/app/src/components/UserList.tsx', errors: 1 },
  ],
});

tester.run('label-in-name', rules['label-in-name'], {
  valid: [
    tsx('export const A = () => <button aria-label="Save draft">Save</button>;'),
    tsx('export const A = () => <button aria-label="Close">×</button>;'),
    tsx('export const A = () => <button aria-label={label}>Save</button>;'),
  ],
  invalid: [
    tsx('export const A = () => <button aria-label="Submit form">Send</button>;', { errors: 1 }),
    tsx('export const A = () => <a href="/x" aria-label="Open settings">Preferences</a>;', { errors: 1 }),
  ],
});
