// 출석체크 연도별 데이터 (chulcheck.html, chulcheckList.html 이 같이 씀)
// - 2026년 : 노션 출석체크 DB → /api/chulcheck (지금까지와 똑같이 보기·저장 가능)
// - 2027년부터 : 와글 Supabase DB (for_wagle 프로젝트 club 스키마) → 보기 전용
//   club.attendance_board / attendance_member / attendance_names 함수가 노션 API 와 같은 모양으로 돌려줌
// - 공개(publishable) 키는 브라우저에 있어도 되는 키. 실제 권한은 DB 함수가 막음
// 의존: supabase-js v2 (CDN, 2027년을 고를 때만 사용)

(function () {
    const API_CHULCHECK = '/api/chulcheck';
    const NOTION_YEAR = 2026;
    const FIRST_DB_YEAR = 2027;
    const SUPABASE_URL = 'https://skpmxrgewpdmlvckzekh.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_1dV_gRdjg3NTWyBiD56t_A_BH-HESQ6';
    const YEAR_KEY = 'wagle.chulcheckYear';

    // 고를 수 있는 연도: 2026(노션) ~ 올해 (최소 2027까지)
    const thisYear = new Date().getFullYear();
    const YEARS = [];
    for (let y = NOTION_YEAR; y <= Math.max(thisYear, FIRST_DB_YEAR); y++) YEARS.push(y);

    let sb = null;
    function db() {
        if (!sb) {
            if (!window.supabase) throw new Error('DB 연결 도구를 불러오지 못했어요. 새로고침해 주세요');
            sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
        }
        return sb.schema('club');
    }
    async function rpc(name, args) {
        const { data, error } = await db().rpc(name, args);
        if (error) {
            if (/Failed to fetch|NetworkError/.test(error.message)) throw new Error('네트워크 연결을 확인해 주세요');
            throw new Error(error.message || 'DB 조회 실패');
        }
        return data;
    }
    async function getJson(url) {
        const response = await fetch(url);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || '불러오기 실패');
        return data;
    }

    function read(key) { try { return localStorage.getItem(key) || ''; } catch (e) { return ''; } }
    function write(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }

    // URL ?year= → 마지막으로 고른 연도 → 올해(목록에 없으면 마지막 연도)
    function initialYear() {
        const fromUrl = parseInt(new URLSearchParams(location.search).get('year'), 10);
        if (YEARS.includes(fromUrl)) return fromUrl;
        const saved = parseInt(read(YEAR_KEY), 10);
        if (YEARS.includes(saved)) return saved;
        return YEARS.includes(thisYear) ? thisYear : YEARS[YEARS.length - 1];
    }
    function rememberYear(year) {
        write(YEAR_KEY, String(year));
        const url = new URL(location.href);
        url.searchParams.set('year', year);
        history.replaceState(null, '', url);
    }

    window.ChulData = {
        YEARS,
        NOTION_YEAR,
        initialYear,
        rememberYear,
        isDb: (year) => year >= FIRST_DB_YEAR,
        // 2026은 노션 하반기(7~12월), 2027부터는 1~12월
        monthRange: (months) => months.length ? `${months[0]}~${months[months.length - 1]}월` : '',

        // 전체 현황 { months, rows }
        async list(year) {
            if (year === NOTION_YEAR) return getJson(`${API_CHULCHECK}?list=1`);
            return rpc('attendance_board', { p_year: year });
        },
        // 명단 { names }
        async names(year) {
            if (year === NOTION_YEAR) return getJson(API_CHULCHECK);
            return { names: await rpc('attendance_names') };
        },
        // 한 사람 기록 { name, point, months, exemptions, readonly }
        async record(year, name) {
            if (year === NOTION_YEAR) return getJson(`${API_CHULCHECK}?${new URLSearchParams({ name })}`);
            return rpc('attendance_member', { p_year: year, p_name: name });
        },

        // 연도 콤보박스 <select> 채우기
        fillYearSelect(select, year) {
            select.innerHTML = YEARS.map(y => `<option value="${y}"${y === year ? ' selected' : ''}>${y}년</option>`).join('');
        },
    };
})();
