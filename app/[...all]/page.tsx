import AppWrapper from '../../components/AppWrapper'

export const dynamicParams = false

export async function generateStaticParams() {
  return [
    { all: ['signin'] },
    { all: ['signup'] },
    { all: ['dashboard'] },
    { all: ['statistics'] },
    { all: ['forecast'] },
    { all: ['wallets'] },
    { all: ['transactions'] },
    { all: ['budgets'] },
    { all: ['goals'] },
    { all: ['manage'] },
    { all: ['bills'] },
    { all: ['debts'] },
    { all: ['planned'] },
    { all: ['wishlist'] },
    { all: ['chat'] },
    { all: ['rules'] },
    { all: ['pay'] },
    { all: ['investments'] },
    { all: ['categories'] },
    { all: ['settings'] },
    { all: ['profile'] },
    { all: ['admin'] },
    { all: ['pet'] },
    { all: ['pet', 'battle'] },
    { all: ['pet', 'stats'] },
    { all: ['pet', 'dress'] },
    { all: ['pet', 'milestones'] },
    { all: ['pet', 'world'] },
    { all: ['pet', 'raids'] },
    { all: ['pet', 'world-boss'] },
    { all: ['pet', 'den'] },
    { all: ['pet', 'stable'] },
    { all: ['pet', 'team'] },
    { all: ['pet', 'friends'] },
    { all: ['pet', 'live'] },
    { all: ['pet', 'chat'] },
    { all: ['pet', 'ranks'] },
    { all: ['pet', 'tower'] },
    { all: ['talents'] },
    { all: ['together'] },
    { all: ['onboarding'] },
    { all: ['privacy'] },
    { all: ['auth', 'callback'] },
  ]
}

export default function Page() {
  return <AppWrapper />
}
