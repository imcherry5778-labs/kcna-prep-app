# KCNA Last-Mile Study Notes
<!-- en: 1a971c10 -->

시험에 맞춰 압축한 노트. 전날 밤에 한 번, 당일 아침에 한 번 더 읽는다. **TRAP**(함정) 표시는 사람들이 점수를 잃는 곳이다.

> **시험 형식:** 객관식 60문제, 90분, 합격선 **75%**.
> **영역별 비중:** Kubernetes Fundamentals **44%** · Container Orchestration **28%** · Cloud Native App Delivery **16%** · Cloud Native Architecture(Observability 포함) **12%**.
> **전략:** Fundamentals에 시간을 가장 많이 쓴다. 보기를 모두 읽는다. KCNA는 미묘한 차이를 묻는다(DaemonSet vs Deployment, ClusterIP vs NodePort, HPA vs VPA vs CA, 정책에서 Flannel vs Calico, kube-proxy vs CNI 트래픽).
>
> **방법:** 용어를 하나씩 따로 외우지 않는다. "Gauge가 무엇인가?"라는 질문이 나오면 Counter / Histogram / Summary도 한 번에 말할 수 있어야 한다. 오답은 보통 그 형제 중 하나다.

## 1. Kubernetes Architecture & Fundamentals (44%)

### Control plane components
<!-- en: b22179c4 -->

| 컴포넌트 | 하는 일 | 시험에 나오는 점 |
|---|---|---|
| **kube-apiserver** | 모든 읽기/쓰기의 정문. etcd와 통신하는 유일한 컴포넌트. | 상태가 없어 수평 확장할 수 있다. 멈추면 아무것도 스케줄링되지 않는다. |
| **etcd** | 분산 키-값 저장소. 클러스터 상태의 **단일 진실 공급원**. | Raft 합의를 쓴다. **YAML이 아니라 etcd를 백업한다.** |
| **kube-scheduler** | Pending Pod마다 노드를 고른다(필터링 후 점수 계산). | Pod를 직접 *배치*하지 않고 `spec.nodeName`을 설정한다. 나머지는 kubelet이 한다. |
| **kube-controller-manager** | 내장 컨트롤러(Deployment, ReplicaSet, Node, Job, EndpointSlice…)를 실행한다. | 각 컨트롤러는 원하는 상태 ↔ 실제 상태를 비교하는 조정 루프다. |
| **cloud-controller-manager** | 클라우드 전용 컨트롤러(Node 수명 주기, Service LB, Route). | 클라우드 벤더 코드를 핵심에서 분리한다. |

### Worker node components
<!-- en: 8111b159 -->

| 컴포넌트 | 하는 일 |
|---|---|
| **kubelet** | API에서 PodSpec을 읽고, CRI로 컨테이너 런타임과 통신하며, 노드와 Pod의 상태를 보고한다. |
| **kube-proxy** | **Service IP**로 가는 트래픽이 뒤의 Pod에 도달하도록 네트워크를 설정한다. 애플리케이션의 Pod 간 트래픽은 **나르지 않는다**. 그것은 CNI를 지난다. |
| **컨테이너 런타임** | 컨테이너를 실행한다. 기본은 **containerd**. dockershim은 **1.24에서 제거**되어 Docker는 더 이상 지원되는 런타임이 아니다. |

### What the Cloud Controller Manager (CCM) actually does
<!-- en: 3327d9dd -->

CCM은 Kubernetes와 기반 클라우드 제공자의 API를 잇는다. 같은 Kubernetes 바이너리가 어디서나 실행되도록 클라우드 전용 코드를 `kube-controller-manager`에서 떼어 냈다. CCM은 **하위 컨트롤러 세 개**를 묶은 것이다:

| 하위 컨트롤러 | 하는 일 |
|---|---|
| **Service 컨트롤러** | **`Service: LoadBalancer`가 만들어지면 클라우드 API를 호출해 실제 클라우드 로드 밸런서를 프로비저닝하고** 외부 IP를 Service의 status에 적는다. |
| **Node 컨트롤러** | 클라우드에서 노드가 삭제된 것을 감지해 K8s에 반영하고, 노드 주소와 존/리전 레이블을 설정한다. |
| **Route 컨트롤러** | 서로 다른 노드의 Pod가 통신할 수 있게 클라우드 네트워크에 라우트를 설정한다. |

**TRAP — *"`Service: LoadBalancer`의 external-IP가 `<pending>`에 멈춰 있다":*** **Cloud Controller Manager**가 처리하지 못하고 있는 것이다. 가능한 원인:

- CCM이 설치되어 있지 않다(베어메탈의 일반 K8s). 베어메탈에서 LoadBalancer Service가 필요하면 **MetalLB**를 쓴다.
- CCM에 클라우드 API를 호출할 IAM 자격 증명이 없다.
- 새 로드 밸런서를 만들 클라우드 할당량이 남아 있지 않다.
- `spec.loadBalancerClass`가 설치되지 않은 컨트롤러를 가리킨다.

오답으로 나오는 *Load Balancer Manager, Cloud Architecture Manager, Cloud Load Balancer Manager*는 지어낸 이름이다. 진짜 이름은 **Cloud Controller Manager**다.

### Every Kubernetes object — the required top-level fields
<!-- en: 83be373a -->

YAML이나 JSON으로 쓰는 모든 K8s 객체는 **바깥 형태가 같다**. 최상위 필드는 네 개다:

| 필드 | 필수? | 무엇인가 |
|---|---|---|
| **`apiVersion`** | ✅ | 사용할 API 버전(`v1`, `apps/v1`, `networking.k8s.io/v1`). |
| **`kind`** | ✅ | 객체의 종류(`Pod`, `Deployment`, `Service`, …). |
| **`metadata`** | ✅ | 이름, **namespace**(metadata *안에* 있다!), 레이블, annotation, 소유자 참조, UID. |
| **`spec`** | ✅ 대부분의 객체 | **원하는 상태**. ConfigMap/Secret은 대신 `data`를 쓴다. |
| `status` | ❌ (컨트롤러가 관리) | 현재 관찰된 상태. 직접 쓰지 않으며 컨트롤러가 갱신한다. |

**TRAPS:**
- *"모든 K8s YAML의 필수 필드는?"* → **`apiVersion`, `kind`, `metadata`**. (대부분의 객체에는 `spec`도 필요하지만, 표준 답은 이 세 개다.)
- **`namespace`는 최상위 필드가 아니라 `metadata`의 하위 필드**다. `namespace`를 `apiVersion` / `kind`와 나란히 둔 보기는 형태가 틀렸다.
- **`data`는 ConfigMap과 Secret에만 있다.** 일반적인 최상위 필드가 아니다. `data`를 `kind` / `metadata`와 묶은 보기를 조심한다.
- `apiVersion`과 `kind`를 혼동하지 않는다. apiVersion은 API 그룹/버전(`apps/v1`)이고, kind는 리소스 종류(`Deployment`)다.

```yaml
apiVersion: apps/v1     # ← 필수
kind: Deployment        # ← 필수
metadata:               # ← 필수
  name: web
  namespace: prod       # ← metadata의 하위 필드, 최상위가 아님!
  labels: { app: web }
spec:                   # ← 대부분의 객체에 필수
  replicas: 3
  selector: { matchLabels: { app: web } }
  template:
    metadata: { labels: { app: web } }
    spec: { containers: [{ name: web, image: nginx:1.27 }] }
```

### The four namespaces a fresh cluster ships with
<!-- en: d8a54c5b -->

일반 Kubernetes 클러스터는 항상 **정확히 이 네 개**의 namespace로 시작한다. 철자를 외운다:

| Namespace | 들어 있는 것 |
|---|---|
| **`default`** | namespace를 지정하지 않고 만든 객체가 놓이는 곳. **주의:** `kube-default`가 *아니라* `default`다. |
| **`kube-system`** | 시스템 컴포넌트: kube-apiserver, kube-controller-manager, 스케줄러, **CoreDNS**, kube-proxy, CNI DaemonSet. **주의:** `system`이 *아니라* `kube-system`이다. |
| **`kube-public`** | **인증되지 않은 사용자를 포함해 누구나** 읽을 수 있다. `cluster-info` ConfigMap이 있다. 그 외에는 거의 항상 비어 있다. |
| **`kube-node-lease`** | **빠른 노드 하트비트**에 쓰는 노드 `Lease` 객체가 있다(1.13부터, 1.17에서 GA). 예전의 "10초마다 Node 상태 갱신" 방식보다 가볍다. |

**TRAPS:**
- *"Kubernetes는 어떤 namespace로 시작하는가?"* → **`default`, `kube-system`, `kube-public`, `kube-node-lease`**(모두 네 개).
- 사용자용 namespace는 `kube-default`가 아니라 `default`다. 앞에 `kube-`를 붙인 보기를 조심한다.
- 시스템 namespace는 `system`이 아니라 `kube-system`이다.
- **`kube-main`과 `kube-primary`는 없다.** 함정 보기다.

### Request flow through the API server
<!-- en: 9e19b3ff -->

모든 API 요청은 다음 단계를 **순서대로** 지난다. 어느 단계에서든 거부되면 저장되기 전에 요청이 실패한다.

1. **인증(Authentication)** — *너는 누구인가?* (TLS 클라이언트 인증서, bearer 토큰, OIDC, ServiceAccount 토큰.)
2. **인가(Authorization)** — *무엇을 할 수 있는가?* (RBAC가 표준이다. ABAC, Node, Webhook도 있다.)
3. **어드미션 제어(Admission control)**
   - **Mutating** 어드미션 웹훅이 먼저 실행된다. 요청을 *수정*할 수 있다(레이블 추가, 사이드카 주입).
   - **Validating** 어드미션 웹훅이 나중에 실행된다. 받아들이거나 거부만 할 수 있다.
   - **Pod Security Admission(PSA)** 은 내장된 *validating* 어드미션 컨트롤러다.
4. **저장(Persistence)** — 이제야 객체가 **etcd**에 기록된다.

**TRAP:** mutating이 validating보다 먼저 실행된다. 외우는 법: **"먼저 고치고, 나중에 검사한다"**. 서류를 검사하기 전에 고치는 것과 같다.

### Scheduler: filter then score
<!-- en: bbd46963 -->

| 단계 | 하는 일 | 예 |
|---|---|---|
| **필터링(predicates)** | Pod를 호스팅할 *수 없는* 노드를 제외한다. | CPU/RAM 부족, 맞는 toleration이 없는 taint, NodeSelector 불일치, 포트 충돌. |
| **점수 계산(priorities)** | 남은 노드의 순위를 매긴다. 점수가 가장 높은 노드가 선택되고, 동점이면 임의로 정한다. | Pod/노드 어피니티, 이미지 지역성, 리소스 균형, 토폴로지 분산. |

알아 두어야 할 다른 스케줄링 제어:

- **Taint**(노드에 설정)는 맞는 **toleration**이 없는 Pod를 밀어낸다.
- **NodeSelector**는 레이블이 반드시 일치해야 한다. **NodeAffinity**는 더 풍부한 표현 방식이다.
- **PodAffinity**는 다른 Pod 가까이에, **PodAntiAffinity**는 멀리 스케줄링한다.
- **TopologySpreadConstraints**는 존/노드에 고르게 분산한다.
- **PriorityClass** + **선점(preemption)**: 우선순위가 높은 Pending Pod가 우선순위가 낮은 실행 중인 Pod를 쫓아낼 수 있다.

### Pod lifecycle
<!-- en: 6a7c46dc -->

**단계(`status.phase`):** `Pending` → `Running` → `Succeeded` / `Failed` / `Unknown`.

**조건(`status.conditions`):**
- `PodScheduled` — 노드가 할당되었다.
- `Initialized` — 모든 init 컨테이너가 끝났다.
- `ContainersReady` — 모든 주 컨테이너가 준비되었다(readiness 통과).
- `Ready` — Pod가 트래픽을 처리할 수 있다(Service가 사용).

**Init 컨테이너 vs 사이드카 컨테이너:**
- **Init 컨테이너**는 주 컨테이너보다 **먼저 차례대로** 실행되고 완료되어야 한다. 준비 작업(DB 마이그레이션, 설정 가져오기)에 쓴다.
- **사이드카 컨테이너**는 이제 **정식 기능**이다(1.29부터 기본으로 켜짐, 1.33에서 GA). `restartPolicy: Always`인 init 컨테이너로, 주 컨테이너와 함께 계속 실행된다. 로그 전송기, 메시 프록시에 쓴다.

**수명 주기 훅:** `postStart`는 컨테이너가 시작된 직후에 실행되고, `preStop`은 SIGTERM 전에 실행된다(연결을 정리하는 데 쓴다). `terminationGracePeriodSeconds`(기본 30초)는 SIGTERM에서 SIGKILL까지의 시간이다.

### Workload controllers — all of them, side by side
<!-- en: a2cb4e5b -->

| 리소스 | 이럴 때 쓴다 | 주의할 점 |
|---|---|---|
| **Pod** | 직접 쓰는 일은 거의 없다. 항상 컨트롤러로 감싼다. | Pod는 스스로 복구하지 않는다. 그것은 컨트롤러의 일이다. |
| **ReplicaSet** | 직접 쓰는 일은 거의 없다. Deployment를 쓴다. | 안정적인 레플리카 집합을 유지한다. |
| **Deployment** | stateless 앱(웹, API). | ReplicaSet을 소유한다. 기본은 롤링 업데이트. |
| **StatefulSet** | 안정적인 네트워크 ID + 유지되는 신원(DB, Kafka, ZooKeeper). | Pod에 순번 이름이 붙는다: `web-0`, `web-1`. `volumeClaimTemplates`로 Pod마다 PVC를 만든다. |
| **DaemonSet** | 노드마다 Pod 하나(로그 전송기, CNI, kube-proxy). | 조건에 맞는 모든 노드에서 실행된다. 배치는 여전히 기본 스케줄러가 하며, 컨트롤러가 추가한 노드 어피니티를 쓴다. |
| **Job** | 완료될 때까지 실행하는 작업. | `parallelism`/`completions`로 병렬 실행할 수 있다. |
| **CronJob** | 일정에 따라 실행하는 Job(cron 식). | 실행이 겹치지 않게 `concurrencyPolicy`를 설정한다. |

**TRAP:** *"노드마다 Pod 하나를 보장하는 워크로드는?"* → anti-affinity를 쓴 Deployment가 아니라 **DaemonSet**.

### Pod resource management & QoS classes — all 3 in one breath
<!-- en: 54fc74db -->

모든 컨테이너는 다음을 선언할 수 있다:

| 필드 | 뜻 |
|---|---|
| **`requests`** | 예약된 용량. 스케줄러가 노드를 고를 때 쓴다. |
| **`limits`** | 엄격한 상한. 넘으면 CPU는 스로틀링되고, 메모리는 **OOM-kill**된다. |

Kubernetes는 이 값을 바탕으로 각 Pod에 **QoS 클래스**를 정한다:

| QoS 클래스 | 조건 | 노드 압박 시 축출 순서 |
|---|---|---|
| **Guaranteed** | **모든** 컨테이너가 CPU와 메모리 **둘 다** `requests == limits`. | 가장 나중에 축출된다. |
| **Burstable** | 적어도 한 컨테이너에 request가 있지만 Guaranteed는 아니다. | Guaranteed보다 먼저 축출된다. |
| **BestEffort** | request나 limit이 전혀 없다. | **가장 먼저** 축출 / OOM-kill된다. |

**Namespace 수준 제어:**

- **`LimitRange`** — namespace 안 컨테이너의 기본 request/limit과 최솟값/최댓값을 설정한다. 어드미션 단계에서 적용된다.
- **`ResourceQuota`** — namespace의 총사용량을 제한한다(예: 최대 Pod 100개, CPU 50개, 메모리 100Gi, PVC 5개).

**TRAP:** 컨테이너에 limit만 있고 request가 없으면 Kubernetes가 limit을 request로 복사한다. CPU와 메모리 모두 limit이 있으면 그 Pod는 **Guaranteed**가 되지만, 스케줄링에 필요한 양이 예상보다 클 수 있다.

### Autoscaling — all 5 axes side by side
<!-- en: 7af2f7ad -->

| 스케일러 | 조절 대상 | 트리거 | 언제 쓰나 |
|---|---|---|---|
| **HPA(HorizontalPodAutoscaler)** | Pod **수**(레플리카). | 메트릭: CPU, 메모리, 커스텀(Prometheus, 외부). CPU/메모리에는 **metrics-server**가 필요하다. | stateless 서비스의 급증하는 트래픽. |
| **VPA(VerticalPodAutoscaler)** | Pod의 **리소스 request**(CPU/RAM). | 시간에 따라 관찰한 사용량. 모드: `Off` / `Initial` / `Recreate` / `InPlaceOrRecreate`(`Auto`는 deprecated). | 알맞은 request를 모르는 워크로드의 적정 크기 조정. |
| **CA(Cluster Autoscaler)** | 노드 그룹의 **노드 수**. | 스케줄링되지 못한 Pending Pod → 확장. 덜 쓰이는 노드 → 축소(약 10분 지연). | 클라우드에서 동적인 클러스터 크기. |
| **KEDA** | **scale-to-zero**를 포함한 Pod 수(HPA를 감쌈). | 이벤트 소스 메트릭: Kafka lag, RabbitMQ 길이, SQS, cron, Prometheus 등. | 이벤트 기반의 들쭉날쭉한 워크로드(큐 작업자, ETL). |
| **Karpenter** | 노드(CA의 대안). | 인스턴스 유형 중에서 골라 필요한 순간에 노드를 프로비저닝. | 더 빠른 확장과 빈틈없는 배치를 원하는 AWS 중심 클러스터. |

**TRAP:** **같은 메트릭에 HPA와 VPA를 함께 쓰지 않는다.** 서로 싸운다. 패턴: 메모리는 VPA를 `Off`/`Initial` 모드로 두고, CPU는 HPA로 스케일링한다.

### Storage: Volumes, PVs, PVCs, StorageClass — and the provisioner reality
<!-- en: 22ebf2ba -->

- **Volume** — Pod의 컨테이너가 접근할 수 있는 디렉터리. 수명이 Pod에 묶인다(일부 타입 제외).
- **PersistentVolume(PV)** — 클러스터 수준의 스토리지 리소스. 관리자가 정적으로, 또는 StorageClass가 **동적으로** 프로비저닝한다.
- **PersistentVolumeClaim(PVC)** — 사용자의 스토리지 *요청*. PV에 1:1로 바인딩된다.
- **StorageClass** — **provisioner** 이름, 매개변수, 회수 정책으로 스토리지의 *등급*을 정의한다.

**튜토리얼이 건너뛰는 부분:** StorageClass는 이름으로 *provisioner*를 가리킨다(예: `ebs.csi.aws.com`, `driver.longhorn.io`, `rancher.io/local-path`). provisioner는 볼륨을 실제로 할당하는 *코드*이며, **PVC가 처리되기 전에 보통 오퍼레이터나 Helm 차트로 클러스터에 설치되어 있어야 한다.**

| Provisioner / 드라이버 | 설치 방법 | 주로 쓰는 클러스터 |
|---|---|---|
| **AWS EBS / EFS / FSx CSI Driver** | EKS 애드온 또는 Helm 차트 | EKS |
| **GCP PD CSI Driver** | GKE에 내장 | GKE |
| **Azure Disk / Files CSI Driver** | AKS에 내장 | AKS |
| **Longhorn** | 오퍼레이터 | 온프레미스 / 홈랩 |
| **Rook(Ceph)** | 오퍼레이터 | 온프레미스 블록 / 오브젝트 / 파일 |
| **OpenEBS** | 오퍼레이터 | 온프레미스 컨테이너 네이티브 |
| **local-path-provisioner** | 매니페스트 하나 | k3s / 개발 |

**TRAP:** *"왜 내 PVC가 `Pending`에 멈춰 있는가?"* — 실무와 시험 모두에서 가장 흔한 답: **요청한 StorageClass의 provisioner가 설치되어 있지 않다.** 오퍼레이터/드라이버를 설치하거나 다른 스토리지 클래스를 지정한다.

**접근 모드:**
- `ReadWriteOnce`(RWO) — 노드 하나가 읽기/쓰기.
- `ReadOnlyMany`(ROX) — 여러 노드가 읽기 전용.
- `ReadWriteMany`(RWX) — 여러 노드가 읽기/쓰기(NFS, CephFS).
- `ReadWriteOncePod`(RWOP) — 정확히 **Pod** 하나가 읽기/쓰기(1.22부터, 1.29에서 GA). RWO보다 엄격하다.

**회수 정책:** `Retain`(데이터 유지, 수동 정리), `Delete`(동적 프로비저닝의 기본값. 기반 볼륨을 삭제), ~~`Recycle`~~(deprecated).

### PodDisruptionBudget (PDB)
<!-- en: d195b33b -->

축출(eviction)을 거치는 **자발적** 중단(`kubectl drain`, 오토스케일러의 축소) 동안 HA 워크로드를 보호한다. Deployment의 롤링 업데이트는 PDB의 제한을 받지 않고 `maxUnavailable` / `maxSurge`를 따른다.

```yaml
spec:
  minAvailable: 2          # 또는 maxUnavailable: 1
  selector: { matchLabels: { app: web } }
```

**TRAP:** PDB는 비자발적 중단(노드 장애, 커널 패닉)을 **막지 못한다**. 그러려면 장애 도메인 여러 곳에 레플리카를 두어야 한다.

### Operators and CRDs
<!-- en: 7dc0f0b4 -->

- **CRD(CustomResourceDefinition)** — 새 API 타입을 선언한다(예: `kind: PostgreSQL`). 만들고 나면 `kubectl get postgresql`이 내장 리소스처럼 동작한다.
- **Operator** — 특정 앱의 운영 지식(백업, 장애 조치, 업그레이드)을 담은 컨트롤러 코드 + CRD.
- **Operator 패턴** = "특정 분야의 리소스를 위한 컨트롤러".
- 도구: **Operator SDK**, **kubebuilder**, **OperatorHub**(커뮤니티 오퍼레이터 목록).
- 유명한 오퍼레이터: cert-manager(인증서), Prometheus Operator, Strimzi(Kafka), Postgres 오퍼레이터들, **대부분의 CSI 스토리지 드라이버**(위 참고).

### Split brain & consensus protocols
<!-- en: d70d6a2c -->

**Split brain** = 분산 시스템이 서로 볼 수 없는 둘 이상의 하위 클러스터로 갈라진 상태. 각 쪽이 자신만 살아 있다고 여겨 리더를 따로 뽑고 쓰기를 받는다. 시스템은 조용히 양립할 수 없는 두 상태로 갈라지고, 분할이 해소되면 데이터가 손상되어 있다.

**방어책: 합의 프로토콜.** 합의 프로토콜은 모든 쓰기에 노드 **과반 정족수(quorum)** 의 동의를 요구한다. 정족수를 가진 쪽만 진행할 수 있고, 소수 쪽은 다시 합류할 때까지 멈춘다.

| 프로토콜 | 사용하는 곳 |
|---|---|
| **Raft** | **etcd**(Kubernetes 컨트롤 플레인 저장소), Consul, CockroachDB, TiKV. MongoDB는 Raft와 비슷한 프로토콜을 쓴다. |
| **Paxos** | Google Chubby, Spanner. Raft의 학문적 조상. |
| **ZAB**(ZooKeeper Atomic Broadcast) | Apache **ZooKeeper**. |

**etcd를 홀수 개(3, 5, 7)의 노드로 운영하는 이유.** 정족수에는 엄격한 과반이 필요하다. 노드 3개면 정족수 = 2 → 장애 1개를 견딘다. 노드 5개면 정족수 = 3 → 2개를 견딘다. 짝수는 도움이 되지 않고(노드 4개도 3개와 똑같이 장애 1개만 견딤) split brain의 동률 상황만 쉽게 만든다.

**Kubernetes에서의 위치:**

- **etcd** 자체가 클러스터 상태의 합의 계층이다. 과반을 잃으면 → 클러스터를 변경할 수 없다(이미 실행 중인 Pod는 계속 실행된다).
- **Kubernetes에서 실행되는 앱**(데이터베이스, 메시지 브로커, 직접 만든 서비스)은 **자신의** 합의를 스스로 책임진다. Kubernetes는 스케줄링과 안정적인 신원(StatefulSet)을 줄 뿐, 앱을 *대신해* 합의를 구현하지 않는다.
- 합의가 필요한 분산 앱은 보통 멤버 탐색, 리더 선출, 정족수 크기를 관리하는 **Operator**로 제공된다.

**TRAPS:**
- *"split brain을 막는 Kubernetes 기능은?"* → **합의 프로토콜**(Raft / Paxos / ZAB). Replication Controller(Pod를 복제할 뿐 조율하지 않음), Rolling update(배포 전략), StatefulSet(신원은 주지만 합의는 하지 않음. 안의 *앱*이 한다)이 아니다.
- *복제 ≠ 합의.* 정족수가 동의한 쓰기 없이 Pod나 데이터를 복제하는 것이 바로 split brain이 *생기는* 방식이다.
- *"HA를 위한 etcd 노드 수는?"* → **홀수이고 ≥ 3**. 프로덕션은 5개(five). 짝수는 장애 허용을 늘리지 않는다.

## 2. Networking & Services (Fundamentals 44% + Orchestration 28%)

### The 4 requirements of the cluster network model
<!-- en: 2c0ea6f6 -->

1. Pod는 다른 모든 Pod와 **NAT 없이** 통신할 수 있다.
2. 노드는 모든 Pod와 NAT 없이 통신할 수 있다.
3. Pod가 보는 자신의 IP와 다른 쪽에서 보는 IP가 같다.
4. Pod 안의 컨테이너는 네트워크 네임스페이스를 공유한다(같은 `localhost`).

**CNI 플러그인**(Cilium, Calico, Flannel, AWS VPC CNI)이 이를 구현한다.

### kube-proxy vs application traffic — two different planes
<!-- en: c5c872d0 -->

흔한 혼동: **kube-proxy는 애플리케이션 패킷을 나르지 않는다**. Service IP를 백엔드 Pod IP로 바꾸는 규칙을 설정하고 뒤로 물러난다.

| | **kube-proxy** | **애플리케이션 / Pod 간 트래픽** |
|---|---|---|
| 흐르는 것 | 없다(패킷 라우터가 아니라 제어 프로그램이다). | Pod 사이의 실제 TCP/UDP/HTTP 패킷. |
| 하는 일 | `ClusterIP:port` → 뒤의 `PodIP:port`로 DNAT하는 **iptables / IPVS / nftables** 규칙을 설정한다. | Pod → 커널 → **CNI** 플러그인 → 상대 Pod의 커널. CNI가 L2/L3 경로(오버레이 또는 BGP)를 처리한다. |
| 계층 | Service 추상화(L4 NAT). | Pod 네트워크(L3 라우팅). |
| 사라지는 경우 | **Cilium이 kube-proxy를 대체할 때** — eBPF가 같은 DNAT를 커널에서 직접 설정하므로 `iptables` 규칙이 없다. | 없다. CNI는 항상 있다. |

**TRAP:** *"Pod 사이의 애플리케이션 트래픽을 라우팅하는 컴포넌트는?"* → kube-proxy가 아니라 **CNI 플러그인**.

### kube-proxy modes
<!-- en: 28f321b4 -->

| 모드 | 상태 | 참고 |
|---|---|---|
| **iptables** | 기본값. | 안정적이고 확장성도 괜찮다. 규칙 조회가 O(n)이라 Service가 수천 개면 느려진다. |
| **IPVS** | 1.35에서 **deprecated**. | 해시 기반이라 대규모에서 iptables보다 빠르고, 더 많은 LB 알고리즘(rr, lc, dh, sh)을 지원한다. |
| **nftables** | **1.33**에서 GA. | iptables의 현대적 후속. IPVS 대신 권장된다. |
| ~~userspace~~ | 제거됨. | 시험에서 고르지 않는다. |

### Service types — each builds on the previous
<!-- en: d15a5a61 -->

| 타입 | 제공하는 것 | 포트 범위 | 흔한 용도 |
|---|---|---|---|
| **ClusterIP**(기본) | 클러스터 **안**의 안정적인 가상 IP. | — | 내부 서비스 간 통신. |
| **NodePort** | ClusterIP + 모든 노드의 포트. | **30000–32767** | LB가 없는 개발 / 온프레미스. |
| **LoadBalancer** | NodePort + 외부 클라우드 LB. | — | 프로덕션 외부 접근(클라우드). |
| **ExternalName** | 외부 호스트로 가는 DNS **CNAME**. 프록시도 IP도 없다. | — | 외부 서비스에 별칭 붙이기. |
| **Headless**(`clusterIP: None`, 별도 타입이 아님) | DNS가 가상 IP 없이 **Pod IP**를 직접 반환한다. | — | StatefulSet의 Pod 간 통신, 직접 만든 로드 밸런싱. |

**TRAP:** LoadBalancer Service에는 NodePort와 ClusterIP도 자동으로 생긴다. 층층이 쌓인다.

### EndpointSlices have replaced Endpoints
<!-- en: b850b305 -->

- 예전 `Endpoints` 객체는 *모든* 백엔드 Pod를 리소스 하나에 나열했고, 엔드포인트가 1000개를 넘으면 문제가 생겼다.
- **EndpointSlice**는 이를 나눈다(기본적으로 조각당 ≤100개). **1.21**부터 기본이며, 원래의 `Endpoints` API는 1.33에서 deprecated되었다.
- kube-proxy와 Ingress 컨트롤러가 EndpointSlice를 사용한다.

### Ingress vs Gateway API
<!-- en: 7018ba1b -->

| | **Ingress** | **Gateway API** |
|---|---|---|
| 상태 | 1.19부터 안정 버전. 여전히 지원되지만 동결되었다(새 기능 없음). | **v1.0**(2023년 10월)부터 GA. CRD로 설치하며 릴리스 주기가 따로 있다. 생태계가 나아가는 방향이다. |
| 역할 | 리소스 타입 하나에 모든 것이 몰려 있다. | **역할 중심:** `GatewayClass`(인프라 제공자), `Gateway`(클러스터 운영자), `HTTPRoute`(앱 개발자). |
| 프로토콜 | 주로 HTTP(S). | HTTP, HTTPS, TLS, TCP, UDP, gRPC. |
| 확장성 | annotation(벤더별이라 이식되지 않음). | 타입이 있는 설정, 이식 가능. |

### DNS in the cluster
<!-- en: 76330f31 -->

- CoreDNS는 `kube-system`에서 Deployment로 실행된다(1.13에서 kube-dns를 대체).
- namespace `prod`의 Service `web`은 **`web.prod.svc.cluster.local`** 로 해석된다.
- Pod는 `<pod-ip-with-dashes>.<namespace>.pod.cluster.local`.
- `/etc/resolv.conf`의 `ndots: 5`는 짧은 이름을 여러 접미사로 차례로 찾는다는 뜻이다. DNS 성능에 영향을 준다.

### Service discovery — both mechanisms in one breath
<!-- en: b12ad642 -->

시험은 "Pod는 서로를 어떻게 찾는가?"를 묻는다. 내장된 답은 **두 개**, 외부 답은 하나다.

| 방법 | 동작 방식 | 언제 쓰나 |
|---|---|---|
| **DNS(CoreDNS)** — 표준 | Pod의 `/etc/resolv.conf`에 클러스터 DNS가 설정된다. `<svc>.<ns>.svc.cluster.local`을 해석하면 Service의 ClusterIP가 나온다. | 항상. 거의 모든 현대 클러스터에서. |
| **환경 변수** — 대체 수단 | Pod가 시작될 때 kubelet이 **이미 있는 모든 Service**의 변수를 넣는다: `<SVC>_SERVICE_HOST`, `<SVC>_SERVICE_PORT`. | DNS가 없어도 쓸 수 있지만 **갱신되지 않는다**. Pod *이후에* 만든 Service는 추가되지 않는다. 오래된 대체 패턴. |
| **서비스 메시**(Istio, Linkerd, Consul) | 사이드카(또는 ambient) 프록시가 트래픽을 가로채 컨트롤 플레인에 경로를 묻고 mTLS / 트래픽 정책을 적용한다. | 더 풍부한 디스커버리: 가중치 라우팅, 서킷 브레이킹, 신원 기반 인증. 운영은 더 복잡해진다. |

**CoreDNS가 만드는 DNS 레코드:**

| Service 종류 | 돌아오는 것 |
|---|---|
| 일반 **ClusterIP** Service | A/AAAA 레코드 → Service의 **ClusterIP**(가상 IP 하나, kube-proxy가 부하를 분산). |
| **Headless** Service(`clusterIP: None`) | A/AAAA 레코드 → **뒤에 있는 모든 Pod IP**를 직접 반환. StatefulSet이 써서 각 Pod를 `<pod>.<svc>.<ns>.svc.cluster.local`로 부를 수 있게 한다. |
| **ExternalName** Service | 외부 호스트로 가는 **CNAME**. 프록시하지 않는다. |
| 이름 있는 포트 | `_<port>._<proto>.<svc>.<ns>.svc.cluster.local`의 **SRV** 레코드. |

**디스커버리 패턴(나올 수 있는 용어):**

- **서버 측 디스커버리** — Kubernetes의 기본 방식. 클라이언트는 안정적인 엔드포인트(Service의 ClusterIP)에 접속하고, 플랫폼의 데이터 플레인(kube-proxy)이 백엔드로 부하를 분산한다. 클라이언트는 백엔드를 전혀 모른다.
- **클라이언트 측 디스커버리** — 클라이언트가 레지스트리(Eureka, Consul)에 백엔드 목록을 물어 직접 하나를 고른다. K8s 밖에서 더 흔하다.

**TRAPS:**
- DNS가 표준이다. **환경 변수 기반 디스커버리는 대체 수단**이며, Pod가 시작된 뒤에 만든 Service를 볼 수 없다.
- **Headless** Service는 DNS에서 가상 IP가 *아니라* Pod IP를 반환한다. 각 Pod를 직접 불러야 할 때 쓴다(데이터베이스, 서로를 아는 클러스터).
- **CoreDNS**가 클러스터 DNS 서버다(1.13부터). 1.13 이전 역사를 묻는 질문이 아니면 "kube-dns"를 고르지 않는다.

### NetworkPolicy and the CNI matrix
<!-- en: 80d3dbef -->

- **Pod 수준의 방화벽.** 레이블로 Pod를 고르고 인그레스/이그레스를 제어한다.
- **기본은 모두 허용**이다. *어떤* NetworkPolicy든 Pod를 선택하기 전까지는 모든 트래픽이 허용된다.
- 정책이 Pod를 선택하면 **명시적으로 허용하지 않은 모든 것이 거부된다**.
- 흔한 패턴: `default-deny-all` 정책을 두고 필요한 것만 허용한다.

**중요한 CNI 표 — 시험이 가장 좋아하는 함정:**

| CNI 플러그인 | Pod 네트워킹 | NetworkPolicy 강제 |
|---|---|---|
| **Flannel** | ✅ | ❌ — 정책 컨트롤러(Calico)가 함께 필요하다. |
| **Calico** | ✅ | ✅ |
| **Cilium** | ✅ | ✅ (eBPF, L7 / 메시 수준 정책도 가능). |
| **Weave Net**(더 이상 유지 관리되지 않음) | ✅ | ✅ |
| **AWS VPC CNI** | ✅ | ✅ (Network Policy 애드온 사용, v1.14+부터). |
| **Canal** | ✅ (Flannel) | ✅ (Calico 구성 요소) — 예전의 "Flannel + Calico" 조합. |

**TRAP:** *"혼자서는 NetworkPolicy를 강제하지 않는(NOT) CNI는?"* → **Flannel.** 가장 자주 나오는 CNI 질문 중 하나다.

### IPv6 / Dual-stack
<!-- en: 984ab035 -->

- 듀얼 스택(IPv4 + IPv6)은 1.23부터 GA다. Pod는 각 패밀리에서 주소를 하나씩 받는다.
- `Service.spec.ipFamilyPolicy`: `SingleStack` / `PreferDualStack` / `RequireDualStack`.

## 3. Container Orchestration & Open Standards (28%)

### The "Big Six" open standards
<!-- en: 333f7033 -->

| 표준 | 표준화하는 것 | 왜 중요한가 |
|---|---|---|
| **OCI Image-spec** | 디스크/레지스트리의 이미지 형식(매니페스트, 설정, 레이어). | 어떤 OCI 이미지든 어떤 OCI 런타임에서나 실행된다. |
| **OCI Runtime-spec** | 런타임이 컨테이너를 설정하고 실행하는 방법(config.json, 네임스페이스, cgroups). | kubelet을 특정 런타임에서 분리한다. |
| **OCI Distribution-spec** | 레지스트리에 이미지를 push/pull하는 HTTP API. | 어떤 클라이언트든 어떤 레지스트리와도 동작한다. |
| **CRI**(Container Runtime Interface) | kubelet과 컨테이너 런타임 사이의 gRPC API. | 벤더와 상관없이 런타임을 바꿀 수 있다. |
| **CNI**(Container Network Interface) | Pod 네트워크를 설정하는 플러그인 스펙. | Calico, Cilium, Flannel 모두 이를 따른다. |
| **CSI**(Container Storage Interface) | 스토리지 드라이버용 플러그인 스펙. | 같은 플러그인이 Kubernetes, Mesos, Nomad에서 동작한다. |

### CRI (Container Runtime Interface)
<!-- en: 5e0b201a -->

- kubelet과 컨테이너 런타임 사이의 **gRPC API**. 벤더 중립적이다.
- **dockershim은 1.24에서 제거되었다.** Docker는 더 이상 직접 지원되는 런타임이 아니며, containerd, CRI-O, 다른 CRI 호환 런타임을 쓴다.
- 런타임은 Docker로 빌드한 이미지를 여전히 *읽을 수 있다*(OCI 이미지이기 때문).

### Runtime hierarchy — know the binary names, not just the project names
<!-- en: 0b161837 -->

시험은 `ps`에서 실제로 보게 될 바이너리 이름을 즐겨 묻는다. 각 줄의 정확한 철자를 외운다:

| 계층 | 바이너리 이름 | 하는 일 |
|---|---|---|
| **고수준 런타임** | **`containerd`**, **`crio`**(CRI-O) | 이미지 pull, 네트워크, 수명 주기 관리. CRI로 kubelet과 통신하고 저수준 런타임에 맡긴다. |
| **저수준 런타임** | **`runc`**(참조 구현), **`crun`**(C 기반, 더 빠름) | 컨테이너를 실제로 만든다: 네임스페이스, cgroups, 시스템 콜 격리. |
| **샌드박스 런타임** | **`runsc`**(gVisor — 사용자 공간 커널), **`kata`**(Kata Containers — 컨테이너마다 가벼운 VM) | 부담은 더 크지만 격리가 강하다. 멀티테넌트, 신뢰할 수 없는 코드, 규정 준수 워크로드에 쓴다. |

**이 계층의 TRAPS:**

- `containerd`는 저수준 런타임이 *아니다*. `runc` **위의** 계층이다.
- **`runsc`는 gVisor의 바이너리**다. `runc`의 오타가 아니다. 계층도 다르고 다른 물건이다.
- **`cgroups`는 Linux 커널 기능**이지 런타임이 아니다. 런타임이 리소스를 제한하려고 *사용하는* 것이다.
- **`docker`는** 1.24부터 **CRI 런타임이 아니다**. 이미지 형식은 여전히 OCI와 호환되지만 kubelet이 데몬과 직접 통신하지 않는다.
- *"샌드박스 런타임은 어느 묶음인가?"* → **`runsc`, `kata`**. (gVisor + Kata Containers.) `runc`/`crun`(저수준)도, `containerd`/`crio`(고수준)도, 물론 `cgroups`도 아니다.

### ImagePullPolicy & private registries
<!-- en: 14cedec6 -->

- **`Always`** — 항상 pull한다. `:latest`이거나 태그가 없을 때의 기본값.
- **`IfNotPresent`** — 노드 캐시에 없을 때만 pull한다. 태그를 명시했을 때의 기본값.
- **`Never`** — 절대 pull하지 않는다(노드에 이미 있는 것만 사용).
- **`imagePullSecrets`** — 비공개 레지스트리 인증용 `kubernetes.io/dockerconfigjson` 타입 Secret의 목록.

### Lightweight Kubernetes & edge / IoT
<!-- en: d6869127 -->

일반 Kubernetes는 무겁다. 다음 배포판은 엣지, IoT, 개발, 단일 노드용으로 가볍게 줄인 것이다:

| 배포판 | 벤더 | 특징 |
|---|---|---|
| **K3s** | Rancher / SUSE(CNCF Sandbox) | kube-apiserver, controller-manager, 스케줄러, **kubelet**, kube-proxy, containerd를 작은 바이너리 하나(100 MB 미만)에 **묶었다**. 기본 저장소는 **SQLite**(HA에는 내장 etcd나 외부 DB). 기본 CNI는 **Flannel**이고 NetworkPolicy 컨트롤러가 내장되어 있다. 기본 인그레스는 **Traefik**. **IoT, 엣지, CI, 홈랩**에서 쓴다. |
| **K3d** | Rancher / SUSE | **Docker 컨테이너 안에서 K3s 클러스터를 실행하는 래퍼**. Docker가 있는 어떤 컴퓨터에서든 단일 또는 멀티 노드 K3s 클러스터를 빠르게 띄울 수 있다. 로컬 개발과 VM 없이 멀티 노드 동작을 테스트하기에 좋다. |
| **K0s** | Mirantis | 바이너리 하나, 호스트 의존성 없음. 엣지에 알맞다. |
| **MicroK8s** | Canonical | snap으로 설치하고 애드온이 쉽다. 개발 / Ubuntu 환경에서 흔하다. |
| **kind** | SIG | Docker 안의 Kubernetes(원본 업스트림 K8s). 로컬 개발 / CI 클러스터. |
| **Minikube** | SIG | 로컬 개발용으로 VM/컨테이너에서 실행하는 단일 노드 K8s. |
| **KubeEdge** | CNCF Graduated | K8s 컨트롤 플레인을 **엣지 장치**까지 넓히며 오프라인에서도 동작한다. IoT 상황용(공장, 매장, 차량)으로 설계되었다. |
| **OpenYurt** | CNCF Incubating | 일반 K8s 클러스터를 여러 지역의 엣지 플랫폼으로 바꾼다. |

**TRAPS:**

- **K3s vs K3d** — 헷갈리기 쉽다. K3s는 가벼운 Kubernetes 배포판 **자체**다. K3d는 **Docker에서 K3s를 실행**한다. 노트북/CI용으로 K3s를 *감싼* 도구다.
- 널리 퍼진 시험 대비 자료에 *"K3s는 kubelet을 쓰지 않지만 호스트에서 kubelet을 실행한다"* 라는 말이 있다. 모순이고 기술적으로도 오해를 부른다. **K3s는 kubelet을 쓴다.** 달라지는 것은 *패키징*이다. kubelet, kube-proxy, 스케줄러, 컨트롤러 매니저, containerd가 별도 데몬이 아니라 **바이너리 하나의 프로세스에 들어 있다**. 시험에 그 문구가 나오면 "kubelet을 별도 데몬으로 실행하지 않는다"로 읽는다.
- 같은 자료에 *"K3s는 kube-proxy로 노드 연결을, K8s는 kube-proxy로 개별 컨테이너를 프록시한다"* 라는 말도 있다. 그런 차이는 없다. **두** 배포판 모두 kube-proxy는 **Service 수준**의 NAT 규칙(`ClusterIP:port` → 백엔드 `PodIP:port`)을 설정한다. 어느 쪽도 컨테이너별 트래픽을 나르지 않으며, Pod 간 패킷은 **CNI**를 지난다.
- Flannel만으로는 NetworkPolicy가 무시되지만, K3s는 자체 NetworkPolicy 컨트롤러를 더하므로 기본 K3s 클러스터에서 정책이 **동작한다**.

**시험에 나오는 엣지 / IoT 활용 사례:**
- 5G 기지국과 멀티 액세스 엣지 컴퓨팅(MEC).
- 소매점, 공장, 자율주행차, 스마트 시티.
- 제약: 제한된 컴퓨팅, 끊기는 네트워크, 연결이 끊겨도 살아남아야 함, 여러 대를 원격으로 관리.

**TRAP:** *"IoT / 엣지용 Kubernetes 배포판은?"* — **K3s**와 **KubeEdge**가 가장 좋은 답이다.

## 4. Security: 4Cs, PSA, RBAC, Supply Chain, Runtime

### The 4Cs of cloud-native security (outside-in)
<!-- en: 20e594a2 -->

| 계층 | 예 |
|---|---|
| **Cloud / 인프라** | 계정 보안 강화, VPC 격리, IAM, KMS, 감사 로그. |
| **Cluster** | API 서버 인증, RBAC, 네트워크 정책, 저장 시 암호화, 컨트롤 플레인 패치. |
| **Container** | 최소 베이스 이미지, root가 아닌 사용자, 읽기 전용 파일 시스템, 취약점 검사. |
| **Code** | 의존성 관리, 시크릿 처리, 입력 검증, TLS, SAST. |

### Pod Security Admission (PSA) and Pod Security Standards (PSS)
<!-- en: be3ce2b5 -->

PSA는 deprecated된 PodSecurityPolicy(PSP, 1.25에서 제거)를 대체했다. 레이블로 **namespace 수준에서** 적용한다:

```yaml
metadata:
  labels:
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/enforce-version: v1.28
```

**세 가지 프로필(규칙) — 3개를 한 번에:**

| 프로필 | 허용하는 것 |
|---|---|
| **Privileged** | 모두. 시스템 / CNI / 모니터링 DaemonSet용. |
| **Baseline** | 불편을 최소화하면서 알려진 권한 상승을 막는다(hostPath, hostNetwork, privileged 컨테이너 금지). |
| **Restricted** | 강하게 제한한다. Baseline에 더해: root 금지, 권한 상승 금지, 모든 capability 제거(drop ALL), seccomp `RuntimeDefault` 또는 `Localhost`, 제한된 볼륨 타입. (읽기 전용 루트 파일 시스템은 좋은 습관이지만 이 프로필에 들어 있지 않다.) |

**세 가지 모드(동작):**

| 모드 | 효과 |
|---|---|
| **enforce** | 위반한 Pod를 거부한다. |
| **audit** | 허용하지만 감사 로그에 남긴다. |
| **warn** | 허용하지만 `kubectl` 사용자에게 경고를 보여 준다. |

**TRAP:** namespace마다 모드를 조합할 수 있다(한 프로필을 enforce하고 더 엄격한 프로필을 audit). 업그레이드가 조용히 동작을 바꾸지 못하게 프로필의 버전을 고정한다.

### RBAC quick reference
<!-- en: b47e763b -->

| 리소스 | 범위 | 짝 |
|---|---|---|
| **Role** | Namespace | RoleBinding |
| **ClusterRole** | 클러스터 전체 | ClusterRoleBinding(또는 한 namespace에만 적용하려면 RoleBinding) |

**주체(Subject):** User, Group, **ServiceAccount**.

**규칙의 형태:** `apiGroups`의 `resources`에 대한 `verbs`(`get`, `list`, `watch`, `create`, `update`, `patch`, `delete`).

**TRAP:** `ClusterRole`을 `RoleBinding`으로 묶으면 그 namespace 안에서만 권한을 준다. `ClusterRoleBinding`으로 묶으면 클러스터 전체에 준다.

### ServiceAccounts
<!-- en: 64c18bbd -->

- 모든 namespace에는 `default` ServiceAccount가 있다.
- Pod는 `/var/run/secrets/kubernetes.io/serviceaccount/`에 토큰을 자동으로 마운트한다.
- **1.24**부터 토큰은 오래 유지되는 Secret 객체에 저장되지 않고 **projected, 시간 제한, 대상(audience) 제한** 토큰이다.
- API 접근이 필요 없는 Pod/SA에는 `automountServiceAccountToken: false`를 설정한다.

### Secrets — what they are, and aren't
<!-- en: 649540f6 -->

- 값은 **base64로 인코딩**될 뿐이며 기본적으로 etcd에 *암호화되지 않은 채* 있다.
- 실제로 암호화하려면 API 서버의 `--encryption-provider-config`로 **저장 시 암호화(encryption at rest)** 를 켠다.
- 대규모 시크릿 관리에는 **External Secrets Operator**, **HashiCorp Vault**, **Sealed Secrets**, 클라우드 KMS를 쓴다.

### Image supply chain (build-time security)
<!-- en: 3997f9dd -->

| 관심사 | 도구 / 표준 |
|---|---|
| 출처를 검증할 수 있게 **이미지에 서명한다**. | **cosign** + **sigstore**(Rekor 투명성 로그, Fulcio CA). |
| 무엇이 들어 있는지 알 수 있게 **SBOM(소프트웨어 자재 명세서)** 을 둔다. | **CycloneDX**, **SPDX** 형식. `syft`나 `trivy`로 만들고 `cosign attest`로 붙인다. |
| 배포하기 전에 이미지를 **취약점 검사**한다. | **Trivy**(가장 흔함), Grype, Clair, Snyk, Anchore. |
| 공격 표면을 줄이는 **작은 베이스 이미지**. | **Distroless**, **scratch**, Alpine. 멀티 스테이지 Docker 빌드. |
| **어드미션 단계에서 이미지 검증**. | **Kyverno**, **Gatekeeper(OPA)**, Connaisseur, Sigstore Policy Controller. |

**빌드 시 지킬 것:** 태그를 다이제스트(`@sha256:…`)로 고정하고, 이미지에서 root로 실행하지 않고, `USER`를 명시하고, 레이어에 시크릿을 남기지 않는다.

### Runtime security (in-cluster security)
<!-- en: fa345d94 -->

| 방법 | 하는 일 |
|---|---|
| **Falco** | 시스템 콜로 런타임 이상 동작을 감지한다(eBPF 또는 커널 모듈). 컨테이너 안 셸 실행, 민감한 파일 읽기, 권한 상승을 알린다. |
| **seccomp** | 컨테이너가 호출할 수 있는 시스템 콜을 걸러 낸다. 프로필: `RuntimeDefault`(권장), `Localhost`(직접 만든 파일), `Unconfined`. |
| **AppArmor** | Linux 경로/capability에 대한 강제 접근 제어(Debian/Ubuntu). |
| **SELinux** | 타입 강제(type enforcement)를 쓰는 강제 접근 제어(RHEL/Fedora). |
| **Linux capabilities** | root 권한을 잘게 나눈 것: `NET_BIND_SERVICE`, `NET_ADMIN`, `SYS_ADMIN` 등. **모두 제거(Drop ALL)하고 필요한 것만 더한다.** |
| **읽기 전용 루트 FS** | `securityContext.readOnlyRootFilesystem: true`. 쓰기 공간은 `emptyDir`를 쓴다. |
| **runAsNonRoot** | `securityContext`에서 root가 아닌 사용자를 강제한다. |

### Admission policy engines
<!-- en: 4ecdef84 -->

| 엔진 | 방식 |
|---|---|
| **Kyverno** | Kubernetes 네이티브 YAML 정책. 새 언어를 배울 필요가 없다. |
| **OPA / Gatekeeper** | **Rego** 정책 언어. 강력하지만 배우기가 더 어렵다. |

**OPA(Open Policy Agent) — 시험에 나오는 네 가지 사실:**

- **Rego로 작성**한다. Python이나 YAML이 *아니다*. Rego는 정책용으로 설계된 선언적 쿼리 언어다.
- **Kubernetes에서** OPA는 **Gatekeeper**로 감싸서 쓴다. API 요청에 OPA 정책을 실행하는 validating 어드미션 컨트롤러다(root로 실행되는 Pod 거부, 레이블 요구 등).
- **범용** — OPA는 Kubernetes 전용이 **아니다**. Terraform 계획, CI/CD 파이프라인, 마이크로서비스 인가(흔히 Envoy ext-authz 필터 이용), 데이터베이스 쿼리 검사 등 policy-as-code가 맞는 곳이면 어디서나 정책을 강제한다.
- **로컬에서 테스트 가능** — `opa test`, `opa eval`, `conftest`는 정책을 클러스터에 올리기 **전에** 테스트 데이터로 실행한다. 검증하려고 배포할 필요가 없다.

**TRAP:** "OPA 정책은 Python으로 작성해야 한다" / "OPA는 Kubernetes 안에서만 동작한다" / "정책은 게시한 뒤에만 테스트할 수 있다"는 모두 틀렸다. 올바른 답의 형태: *"Kubernetes는 이를 이용해 요청을 검증하고 정책을 적용할 수 있다."*

## 5. Cloud Native Architecture & Delivery (Delivery 16%)

### 12-Factor App
<!-- en: bebfd06c -->

이름을 외운다. 질문은 보통 상황을 제시하고 어떤 요소를 어겼는지 묻는다.

| # | 요소 | 한 줄 설명 |
|---|---|---|
| 1 | **Codebase**(코드베이스) | 앱마다 저장소 하나, 배포는 여러 번. |
| 2 | **Dependencies**(의존성) | 명시적으로 선언하고 격리한다(`package.json`, `requirements.txt`, lockfile). |
| 3 | **Config**(설정) | 코드가 아니라 **환경 변수**에 저장한다. |
| 4 | **Backing services**(지원 서비스) | 붙였다 바꿀 수 있는 리소스로 다룬다(URL/자격 증명). |
| 5 | **Build, release, run**(빌드, 릴리스, 실행) | 단계를 엄격히 분리한다. |
| 6 | **Processes**(프로세스) | **상태가 없고(stateless)** 아무것도 공유하지 않는다. 상태는 외부에 저장한다. |
| 7 | **Port binding**(포트 바인딩) | 앱이 서버를 스스로 포함하고 포트를 노출한다. |
| 8 | **Concurrency**(동시성) | 키우기만 하지 말고 **옆으로 늘린다**(프로세스 추가). |
| 9 | **Disposability**(폐기 용이성) | 빠른 시작, **우아한 종료(graceful shutdown)**(SIGTERM 처리). |
| 10 | **Dev/prod parity**(개발/프로덕션 일치) | 환경을 최대한 비슷하게 유지한다. |
| 11 | **Logs**(로그) | stdout/stderr로 가는 이벤트 스트림으로 다룬다. 로컬 파일에 **쓰지 않는다**. |
| 12 | **Admin processes**(관리 프로세스) | 일회성 작업(마이그레이션)을 앱과 같은 환경에서 실행한다. |

### Microservices vs monolith vs SOA
<!-- en: e71b768b -->

- **모놀리스** — 배포 단위가 하나. 시작은 단순하지만 팀을 늘리기 어렵다.
- **SOA** — 서비스들이 엔터프라이즈 서비스 버스를 공유하며, 계약이 무거운 경우가 많다.
- **마이크로서비스** — 작고, 독립적으로 배포할 수 있으며, 자신의 데이터 저장소를 소유한다. 네트워크가 경계다.

### Deployment strategies — all 5 in one breath
<!-- en: 2cfed1c4 -->

| 전략 | 일어나는 일 | 리소스 비용 | 위험 |
|---|---|---|---|
| **Recreate** | 기존 것을 모두 죽이고 새것을 모두 시작한다. | 낮음 | **중단 시간이 생긴다.** |
| **RollingUpdate**(Deployment의 기본값) | 조금씩 교체한다. `maxSurge`, `maxUnavailable`로 조정. | 롤아웃하는 동안 조금 더 든다 | 중간. 잠시 두 버전이 함께 서비스된다. |
| **Blue-Green** | 환경 두 개를 나란히 두고 트래픽을 한 번에 전환한다. | 전환하는 동안 **리소스 2×**. | 낮음. 되돌리면 즉시 롤백된다. |
| **Canary** | 트래픽의 작은 비율(%)을 v2로 보내고 점점 늘린다. | 조금 더 든다. | 가장 낮음. 실패하면 프로덕션이 아니라 카나리만 닫는다. 도구: **Argo Rollouts**, **Flagger**. |
| **A/B test** | 사용자 속성(헤더, 쿠키)으로 라우팅한다. | 조금 더 든다. | 엄밀히는 배포 전략이 아니라 기능 공개 전략이다. |

### GitOps — the four principles + the two tools
<!-- en: 3f0acda8 -->

**OpenGitOps**(CNCF 워킹 그룹)는 GitOps를 네 가지 원칙으로 정의한다. 시험 질문이 여기서 나오므로 외운다:

| 원칙 | 뜻 |
|---|---|
| **Declarative**(선언적) | 원하는 상태를 명령형(스크립트)이 아니라 선언적으로(YAML, 매니페스트) 표현한다. |
| **Versioned & immutable**(버전 관리 & 불변) | 전체 기록이 있는 버전 관리 저장소(Git)에 저장한다. 과거 상태를 복구할 수 있다. |
| **Pulled automatically**(자동 pull) | 소프트웨어 에이전트가 클러스터 상태를 저장소에 맞게 **자동으로 조정한다**. |
| **Continuously reconciled**(계속 조정) | 에이전트가 계속 지켜본다. 클러스터와 저장소의 드리프트를 바로잡거나 알린다. |

**Pull vs push:**

| 모델 | 동작 방식 | 장단점 |
|---|---|---|
| **Pull**(GitOps 표준) | **클러스터 안의** 에이전트(Argo CD, Flux)가 저장소를 지켜보다가 변경을 적용한다. | 클러스터 자격 증명을 CI에 노출하지 않는다. 드리프트를 계속 감지한다. |
| **Push** | CI 파이프라인이 클러스터 밖에서 `kubectl apply`를 실행한다. | 설정은 더 단순하다. CI가 클러스터 자격 증명을 가지며 드리프트 루프가 없다. **이것은 GitOps가 아니라 일반적인 CI/CD다.** |

**대표적인 GitOps 컨트롤러 두 개 — 둘 다 git을 지켜보고, 둘 다 pull한다:**

| | **Argo CD** | **Flux** |
|---|---|---|
| 방식 | 애플리케이션 중심, UI 중심. | 작은 컨트롤러들로 구성(`source-controller`, `kustomize-controller`, `helm-controller`, `notification-controller`). |
| 주요 CRD | `Application`, `ApplicationSet`. | `GitRepository`, `Kustomization`, `HelmRelease`. |
| 멀티 클러스터 | `ApplicationSet` generator(cluster, list, git). | 클러스터를 가리키는 여러 `Kustomization`으로 기본 지원. |
| 강점 | 시각적 운영, 대시보드, 복잡한 sync wave와 훅. | 모듈식, 조합 가능, GitOps Toolkit 기본 요소. |

**이미지 태그 자동화 — CI와 고리 잇기:**

GitOps 도구는 **이미지를 빌드하지 않는다**. CI가 새 이미지를 빌드해 push한 뒤, GitOps 도구가 새 태그를 보고 롤아웃하려면 *무언가*가 Git의 YAML을 갱신해야 한다:

- **Flux Image Update Automation** — Flux가 레지스트리를 지켜보다가 새 태그를 Git에 자동으로 커밋한다.
- **Argo CD Image Updater** — 같은 개념, 별도 컴포넌트.
- **수동** — CI가 새 태그를 커밋한다(PR 또는 직접).

**Git의 시크릿 — 절대 평문으로 두지 않는다:**

| 방식 | 하는 일 |
|---|---|
| **Sealed Secrets**(Bitnami) | 클러스터 안의 컨트롤러가 복호화한다. 그 클러스터만 복호화할 수 있는 `SealedSecret`을 커밋한다. |
| **SOPS**(Mozilla에서 시작, 지금은 CNCF) | KMS / age / GPG로 값 단위로 암호화한다. Flux가 SOPS를 기본 지원한다. |
| **External Secrets Operator** | 런타임에 Vault / 클라우드 KMS에서 실제 시크릿을 가져온다. Git에는 참조만 있고 암호문도 저장하지 않는다. |

**TRAPS:**

- *"git 저장소의 변경을 모니터링하는 도구는?"* → **Flux 또는 Argo CD.** 둘 다 pull 기반 GitOps 컨트롤러다. **Terraform**은 GitOps가 아니라 push 기반 IaC다. **Tekton**은 GitOps가 아니라 CI 프레임워크다. `kubectl apply`를 실행하는 Jenkins는 GitOps가 아니라 push 방식 CI/CD다.
- *"Git에 YAML을 저장하면 GitOps다"* — 불완전하다. GitOps를 만드는 것은 **조정 루프**다.
- Argo CD와 Flux는 **이미지를 빌드하지 않는다**. 저장소에서 선언적 상태를 pull한다. 빌드는 CI와 짝지어 해결한다.
- GitOps에서 가장 안전한 롤백은 `git revert`다. 원하는 상태를 바꾸면 에이전트가 맞춘다.

### CI vs CD vs CD
<!-- en: b6619a13 -->

- **Continuous Integration**(지속적 통합) — 모든 변경을 자동으로 빌드하고 테스트한다.
- **Continuous Delivery**(지속적 전달) — 통과한 모든 빌드를 *배포할 수 있다*. 릴리스는 사람이 버튼을 누른다.
- **Continuous Deployment**(지속적 배포) — 통과한 모든 빌드를 자동으로 *배포한다*.

**클라우드 네이티브 CI 도구:** **Tekton**(Kubernetes에서 CRD로 만드는 파이프라인), **Argo Workflows**(DAG 워크플로), Jenkins(여전히 흔함), GitHub Actions, GitLab CI.

### CI/CD vs IaC vs GitOps — three things people mash together
<!-- en: 5aa62da6 -->

클라우드 네이티브 면접과 시험에서 가장 많이 혼동하는 세 가지다. 생각은 겹치지만(셋 다 Git을 쓰고, 셋 다 "DevOps 자동화"다) **다루는 대상이 다르다**.

| | **CI/CD** | **IaC(Infrastructure as Code)** | **GitOps** |
|---|---|---|---|
| **만들어 내는 것** | 빌드, 테스트, 배포된 **애플리케이션 아티팩트**(이미지, 바이너리, 릴리스). | 프로비저닝된 **인프라**: 클라우드 계정, VPC, VM, IAM, DNS, K8s 클러스터 자체. | 조정된 **클러스터 상태**: 기존 클러스터 안의 워크로드, Service, ConfigMap. |
| **바꾸는 대상** | 코드 → 이미지. | 클라우드 리소스. | Kubernetes 객체. |
| **대표 도구** | Jenkins, GitHub Actions, GitLab CI, CircleCI, **Tekton**, Argo Workflows. | **Terraform** / OpenTofu, Pulumi, AWS CloudFormation, Bicep, **Crossplane**, AWS CDK, Ansible(구성 관리). | **Argo CD**, **Flux**. |
| **실행되는 곳** | 빌드 서버 / 러너. 보통 대상 환경 *밖*. | 로컬이나 CI 러너. **push** 모델. | **Pull** 모델. 에이전트가 클러스터 *안*에서 실행된다. |
| **주기** | 커밋 / PR / 릴리스마다. | 더 드물게. 인프라를 바꿔야 할 때. | 계속 조정. 드리프트를 자동으로 되돌린다. |
| **"…하고 싶다"의 예** | "PR마다 앱을 빌드하고 테스트해 내보내고 싶다." | "이런 노드 그룹과 IAM 역할로 새 EKS 클러스터를 만들고 싶다." | "프로덕션 클러스터의 `Deployment`가 Git 저장소와 일치하게 하고 싶다." |

**겹치는 부분(혼동의 진짜 원인):**

- **IaC는 흔히 CI/CD가 *실행한다*.** GitHub Actions 워크플로에서 `terraform apply`를 실행한다고 Terraform이 CI/CD 도구가 되지는 않는다. CI/CD가 IaC를 조율하는 것이다.
- **셋 다 Git을 진실 공급원으로 쓴다.** YAML이나 `.tf`를 Git에 저장하는 것은 자동화의 시작일 뿐, 셋을 구별하는 기준이 아니다.
- **Crossplane은 IaC와 Kubernetes의 경계를 흐린다.** 클라우드 인프라(RDS, S3, IAM)를 Kubernetes 객체처럼 보이게 해, Argo CD의 조정으로 클라우드 리소스도 만들 수 있다. GitOps와 IaC 사이의 고리를 잇는다.

**TRAPS:**

- *"GitOps 도구는?"* → **Argo CD 또는 Flux.** **Terraform은 GitOps가 아니라 IaC다.** Tekton은 GitOps가 아니라 CI다. `kubectl apply`를 실행하는 Jenkins는 GitOps가 아니라 push 방식 CI/CD다.
- *"IaC 도구는?"* → **Terraform / OpenTofu / Pulumi / CloudFormation.** Argo CD와 Flux는 IaC가 아니다. (Crossplane과 함께 쓰지 않는 한) 클라우드 리소스를 프로비저닝하지 않는다.
- *"Tekton은 GitOps다"* → 거짓. Tekton은 Kubernetes 네이티브 **CI 파이프라인 프레임워크**다. 파이프라인은 CRD이고 빌드 단계는 Pod로 실행된다. 빌드하고 테스트할 뿐, 클러스터 상태를 Git에 맞추지 않는다.
- **Kubernetes 자체는 IaC로 만들고, 그 위의 앱은 CI/CD나 GitOps로 실행한다.** "클러스터"와 "클러스터 안에서 실행되는 것"을 섞지 않는다.

### Helm vs Kustomize
<!-- en: 73ebba77 -->

| | **Helm** | **Kustomize** |
|---|---|---|
| 방식 | 템플릿 엔진 + 패키지 매니저. | 오버레이 엔진. base를 패치한다. 템플릿 없이 순수 YAML. |
| 파일 | `Chart.yaml`, `values.yaml`, `templates/*.yaml`, `charts/`(의존 차트). | `kustomization.yaml`, `base/`, `overlays/`. |
| 버전 관리 | 차트 버전, 릴리스, Helm 기록으로 롤백. | Git 리비전. Argo / Flux와 연동. |
| 강점 | 배포, 의존성 관리, 서드파티 차트. | 단순함, 템플릿 문법 없음, kubectl 내장(`kubectl apply -k`). |
| 훅 | `pre-install`, `post-upgrade` 등. | 없음. 순수 오버레이. |
| Helm 2 → 3 | **Helm 3에서 Tiller가 제거되었다.** 클라이언트만 있다. |  |

### Service mesh — the two components, every name they go by
<!-- en: 94f724fe -->

서비스 메시의 구성 요소는 **정확히 두 묶음**이다. 시험이 이름을 바꿔 가며 내므로 각각의 다른 이름도 알아 둔다:

| 구성 요소 | 다른 이름 | 하는 일 | 예 |
|---|---|---|---|
| **서비스 프록시(service proxy)**(**데이터 플레인**, **사이드카**라고도 함) | "service proxy", "data plane", "sidecar proxy", "ambient proxy" | 모든 Pod 옆에 있으면서 드나드는 **모든 트래픽을 가로챈다**. 실제 패킷을 나른다. | **Envoy**(가장 많이 쓰임), Linkerd-proxy, Cilium eBPF 데이터 플레인. |
| **컨트롤 플레인(control plane)** | (그냥 "control plane") | 프록시를 **설정한다**: 라우팅 규칙, mTLS 인증서, 정책을 내려보낸다. 애플리케이션 트래픽을 직접 나르지 않는다. | **istiod**(Istio), Linkerd 컨트롤 플레인, Consul 서버. |

- 메시가 제공하는 것: 서비스 간 **mTLS**, 재시도/타임아웃, 트래픽 분할, **서킷 브레이킹**, 관측용 메트릭, 신원 기반 정책.
- 대표 제품: **Istio**, **Linkerd**, **Consul Connect**, **Cilium service mesh**(사이드카 없음, eBPF).
- "사이드카 없는(sidecar-less)" / "ambient" 메시(Ambient Istio, Cilium)는 데이터 플레인을 Pod별 사이드카에서 노드별 또는 eBPF 기반 프록시로 옮긴다. 구성 요소 두 개는 그대로이고 배치 형태만 다르다.

**TRAPS:**
- *"서비스 메시의 일반적인 구성 요소는?"* → **서비스 프록시 + 컨트롤 플레인**. "데이터 플레인과 런타임 플레인"이 아니다(런타임 플레인이라는 것은 없다). "트레이싱과 로그 저장소"도 아니다(그것은 메시의 *구성 요소*가 아니라 관측 *출력*이다). "서킷 브레이킹과 Pod 스케줄링"도 아니다(Pod 스케줄링은 kube-scheduler의 일이다).
- 메시는 mTLS, 재시도, 트래픽 제어를 **더한다**. CNI를 **대체하지 않는다**. Pod 간 패킷은 여전히 CNI를 지나고, 프록시는 Pod 경계에서 이를 가로챌 뿐이다.

### Serverless on Kubernetes
<!-- en: 92f5c960 -->

| 도구 | 하는 일 |
|---|---|
| **Knative Serving** | **scale-to-zero**, 트래픽 분할, revision을 갖춘 HTTP 서비스. 기본으로 자체 오토스케일러(KPA)를 쓴다. |
| **Knative Eventing** | **CloudEvents**용 pub/sub: 채널, 브로커, 트리거, 소스/싱크. |
| **KEDA** | HPA를 감싸는 이벤트 기반 오토스케일러. 외부 소스(Kafka, SQS, RabbitMQ, Prometheus, cron)에 따른 scale-to-zero를 더한다. |
| **OpenFaaS** | Kubernetes에서 동작하는 FaaS 프레임워크. |

**FaaS vs PaaS vs CaaS:**
- **CaaS**(Containers-as-a-Service) — 컨테이너를 가져오면 오케스트레이션해 준다(일반 Kubernetes).
- **PaaS** — 코드를 가져오면 빌드 + 배포 + 스케일링을 처리한다(Heroku 방식).
- **FaaS** — 함수를 가져오면 호출 + 스케일링을 처리한다(Lambda, Knative).

**서버리스가 맞지 않는 경우:** 꾸준히 많은 처리량, 오래 실행되는 상태 있는 워크로드, 콜드 스타트가 문제가 되는 지연 민감 경로.

### Roles & personas (who does what)
<!-- en: a280ef12 -->

| 역할 | 맡는 것 | 관심사 |
|---|---|---|
| **클러스터 관리자 / 플랫폼 엔지니어** | 클러스터 수명 주기, 업그레이드, RBAC, 네트워킹, 인그레스, 관측 가능성, 표준 경로(golden path). | 안정성, 멀티테넌트 공정성, 비용. |
| **애플리케이션 개발자** | 앱 코드, 컨테이너 이미지, 자기 서비스의 매니페스트/Helm 차트. | 배포까지 걸리는 시간, 디버깅하기 쉬움. |
| **DevOps 엔지니어** | CI/CD 파이프라인, IaC, 개발과 프로덕션 사이의 자동화. | 반복 가능성, 배포 안전성. |
| **SRE** | SLO, 에러 버짓, 장애 대응, 런북. | 안정성과 속도의 균형. |
| **보안 엔지니어** | RBAC 검토, 이미지 검사 정책, 런타임 보안, 감사. | 최소 권한, 공급망 무결성. |
| **네트워크 관리자** | CNI, 인그레스, DNS, 서비스 메시. | 지연 시간, 망 분리. |
| **스토리지 관리자** | StorageClass 설계, PV 프로비저닝, 백업, 재해 복구. | 내구성, 처리량. |

### Community, governance, and **deprecation policy**
<!-- en: b8cbad45 -->

- **CNCF**는 Linux Foundation 산하에 있다.
- **Technical Oversight Committee(TOC)** — 프로젝트를 받아들이고 승격한다. **Governing Board** — 자금/사업을 담당한다.
- **성숙도 단계:** Sandbox → Incubating → Graduated.
  - **Sandbox:** 실험적이며 폭넓게 받아들인다.
  - **Incubating:** 실제 프로덕션 사용자(독립적인 곳 ≥3), 건강한 기여자, 명확한 거버넌스.
  - **Graduated:** 성숙한 거버넌스, 보안 감사, 폭넓은 도입(Kubernetes, Prometheus, Helm, Envoy, Argo, Flux, etcd, containerd, OpenTelemetry, Cilium, Istio, Linkerd, CoreDNS, Fluentd…).
- **Kubernetes 거버넌스:**
  - **SIG**(Special Interest Group)가 영역을 맡는다: api-machinery, network, scheduling, node, storage 등.
  - **WG**(Working Group) — 여러 SIG에 걸치고 기간이 정해져 있다.
  - **KEP**(Kubernetes Enhancement Proposal) — 사소하지 않은 모든 변경을 이끄는 설계 문서.
- **릴리스 주기:** 1년에 마이너 버전 약 3개. 각 마이너 버전을 약 14개월 지원한다. 업스트림에는 **공식 LTS가 없다**. 관리형 서비스(EKS, GKE, AKS)가 지원을 연장한다.
- **적합성(Conformance):** **CNCF Certified Kubernetes** 프로그램. 배포판이 테스트 모음을 통과해야 그 이름을 쓸 수 있다.

**Kubernetes deprecation 정책 — 안정성 수준 3개를 한 번에:**

| 안정성 | deprecated 발표 뒤 최소 지원 |
|---|---|
| **Stable(GA)** | deprecated되어도 Kubernetes의 **같은 메이저 버전 안에서는 제거되지 않는다**. |
| **Beta** | 최소 9개월 또는 마이너 릴리스 3번(더 긴 쪽). |
| **Alpha** | 없음. 알파 API는 어느 릴리스에서든 바뀌거나 사라질 수 있다. |

그래서 `apps/v1` 같은 안정 API 버전은 Kubernetes가 v1인 동안 계속 남는다. 사라지는 것은 베타 버전이며, 업그레이드할 때 베타를 쓰던 매니페스트가 깨지는 이유다.

**TRAP:** 오래된 학습 자료는 안정 API가 deprecated된 뒤 *"12개월 또는 릴리스 3번"* 동안 유지된다고 한다. 예전 정책 문구다. 지금 정책은 GA 버전이 같은 메이저 버전 안에서 제거되지 않는다고 한다.

## 6. Cloud Native Observability (12% together with Architecture)

### The three signals + the unifier
<!-- en: fdabc70f -->

| 신호 | 답하는 질문 | 흔한 도구 |
|---|---|---|
| **메트릭(Metrics)** | "시스템 성능은 어떤가? 지금 무언가 고장 났는가?" | **Prometheus**, 시각화는 Grafana. |
| **로그(Logs)** | "무슨 일이 있었나? 왜 실패했나?" | 전송기: **Fluent Bit**(가벼움, C), **Fluentd**(더 무거움, Ruby), **Filebeat**(Elastic의 Go 전송기). 저장소: **Loki**(레이블 기반, 저렴), **Elasticsearch**(전체 텍스트, 무거움), **OpenSearch**(AWS의 Elastic 포크, OpenSearch Foundation). |
| **트레이스(Traces)** | "요청 경로의 어디가 병목인가?" | **Jaeger**, **Zipkin**, **Tempo**. |
| **(통합)** | 셋 모두를 위한 하나의 SDK 모음과 전송 프로토콜. | **OpenTelemetry(OTel)** — OpenTracing + OpenCensus를 대체한다. |

**TRAP — *"관측 도구가 보통 모니터링하지 않는(NOT) 것은?"* → 로그 *파일***. 관측 도구는 디스크의 파일이 아니라 **로그 스트림**(12-Factor: 플랫폼이 모은 stdout/stderr)을 받아들인다. 네트워크 지연, 처리량, 애플리케이션 재시작은 모두 일반적인 관측 대상이다.

**Exemplar**는 메트릭을 트레이스와 연결한다(히스토그램 버킷에 트레이스 ID를 담을 수 있어, "p99 지연이 튀었다"에서 느린 요청으로 바로 갈 수 있다).

### Prometheus essentials
<!-- en: 96368bec -->

- **Pull 기반** — Prometheus가 일정 간격(기본 15초~1분)으로 대상을 긁는다. 앱은 `/metrics`를 노출한다.
- **Exporter**는 Prometheus 형식이 아닌 메트릭을 변환한다(node-exporter, kube-state-metrics, blackbox-exporter).
- **장기 저장:** Thanos, Cortex, Mimir.
- `metrics-server`는 Prometheus가 **아니다**. HPA와 `kubectl top`이 쓰는 작은 인메모리 메트릭 서비스다.
- **OpenMetrics**는 Prometheus 노출 형식을 공식화한 것이다. 형태는 같고 벤더 중립 표준이다.

### Prometheus metric types — all 4 in one breath
<!-- en: 77503393 -->

질문의 형태: *"올라가기도 하고 내려가기도 하는 숫자 값 하나를 나타내는 타입은?"* → **Gauge**. 오답은 항상 형제 중 하나이므로 네 개를 함께 알아 둔다.

| 타입 | 동작 | 예 | 쿼리 패턴 |
|---|---|---|---|
| **Counter** | 단조 **증가만** 한다(재시작할 때만 초기화). | `http_requests_total`, `errors_total`. | 시간 창에 `rate(...)`. |
| **Gauge** | **올라가고 내려간다**. 순간값 하나. | `memory_in_use_bytes`, `pods_pending`, `temperature_celsius`. | 값을 그대로 읽거나 `avg_over_time(...)`. |
| **Histogram** | 관측값을 버킷에 나눈다. 분위수를 서버에서 **쿼리할 때** 계산한다. | `request_duration_seconds_bucket`. | `histogram_quantile(0.99, rate(..._bucket[5m]))`. 여러 인스턴스를 합칠 수 있다. |
| **Summary** | 분위수를 **클라이언트에서** 계산한다. | `request_duration_seconds_summary`. | 미리 계산된 분위수 레이블을 읽는다. 잘 합쳐지지 않는다. |

**TRAP:** 분산 시스템에서는 Histogram > Summary. Summary의 분위수는 여러 인스턴스에 걸쳐 평균을 낼 수 없기 때문이다.

### Health probes — what they are, how they relate, who runs them
<!-- en: 25b8d2ef -->

**프로브란.** 프로브는 **kubelet**이 각 컨테이너에 주기적으로 실행하는 상태 검사다. "살아 있는가 / 준비되었는가 / 시작이 끝났는가?"를 묻고 답에 따라 반응한다.

**누가 실행하나.** **노드의 kubelet**이다. API 서버도, 중앙 컨트롤러도 아니다. 각 노드의 kubelet이 자기가 실행하는 컨테이너를 검사한다. HTTP/TCP 프로브는 kubelet이 노드의 네트워크 네임스페이스에서 직접 연결하고, `exec`는 컨테이너 런타임의 exec API로 컨테이너 **안에서** 명령을 실행한다. 그런 다음 kubelet이 결과를 API 서버의 Pod status에 적는다.

**세 가지 종류 — 셋을 한 번에:**

| 프로브 | 실패하면 | 용도 |
|---|---|---|
| **liveness** | **kubelet이 컨테이너를 다시 시작한다**(Pod의 `restartPolicy`와 백오프를 따름). | "앱이 살아 있는가, 교착 상태에 빠졌는가?" |
| **readiness** | 엔드포인트 컨트롤러가 Pod IP를 EndpointSlice에서 뺀다. **트래픽이 끊기고** 컨테이너는 계속 실행된다. | "지금 앱이 서비스할 준비가 되었는가?" 느린 준비, 빠진 의존성, 가득 찬 큐. |
| **startup** | 통과할 때까지 liveness와 readiness를 모두 멈춘다. | 부팅 중에 liveness가 죽일 수 있는, 시작이 느린 앱(Java, 큰 캐시). |

**서로의 관계(시험에 나오는 상호작용):**

1. **Startup이 먼저 실행된다.** startup 프로브가 아직 실패하는 동안 liveness와 readiness 프로브는 평가되지 *않는다*.
2. startup이 통과하면 **liveness와 readiness가** 컨테이너가 끝날 때까지 각자의 일정으로 **병렬로 실행된다**.
3. **Pod의 `Ready` 조건 = 모든 컨테이너의 readiness 프로브가 통과.** 이것이 Pod로 가는 Service 트래픽을 여닫는다.
4. **Liveness 실패는 컨테이너를 다시 시작하고, readiness 실패는 트래픽만 뺀다.** 한쪽이 다른 쪽으로 바로 이어지지 않는다.

**프로브 방법 — 검사하는 네 가지 방법:**

| 방법 | kubelet이 하는 일 | 성공의 뜻 |
|---|---|---|
| **`httpGet`** | 컨테이너 포트로 HTTP GET을 보낸다. | 상태 코드가 **200–399**. |
| **`tcpSocket`** | 포트에 TCP 연결을 연다. | 연결에 성공한다. |
| **`exec`** | 런타임의 exec API로 컨테이너 안에서 명령을 실행한다. | 명령이 **상태 0**으로 끝난다. |
| **`grpc`** | gRPC 상태 검사를 호출한다(1.24부터, 1.27에서 GA). | gRPC `SERVING` 응답. |

**프로브 매개변수(시간):**

| 필드 | 기본값 | 뜻 |
|---|---|---|
| `initialDelaySeconds` | 0 | 컨테이너가 시작된 뒤 첫 프로브까지 기다리는 시간. |
| `periodSeconds` | 10 | 얼마나 자주 검사하는가. |
| `timeoutSeconds` | 1 | 프로브 한 번의 응답을 기다리는 시간. |
| `failureThreshold` | 3 | 조치하기 전까지의 연속 실패 횟수. |
| `successThreshold` | 1 | 다시 통과로 바뀌는 데 필요한 연속 성공 횟수(readiness에서만 바꿀 수 있음). |

**실제로 걸려드는 TRAPS:**

- *Liveness 프로브가 데이터베이스를 호출하는 `/`를 검사한다* → DB가 잠깐 멈추면 kubelet이 멀쩡한 앱을 계속 재시작한다. **Liveness는 프로세스 내부 상태만 검사해야 한다.** "다른 것에 의존하는" 검사에는 **readiness**를 쓴다.
- *시작이 느린 앱 + liveness 프로브만 있음* → kubelet이 부팅 중에 죽인다. `failureThreshold`를 넉넉하게 준 **startup 프로브를 추가한다**.
- *TCP 프로브만으로는 앱이 정상인지 검증되지 않는다* — 포트가 열려 있는지만 안다. 실제 상태 엔드포인트에 `httpGet`을 쓰는 편이 낫다.
- **프로브는 API 서버가 아니라 kubelet이 실행한다.** "어떤 컴포넌트가 상태 검사를 수행하는가?" → kubelet.
- readiness 프로브가 실패해도 **컨테이너는 재시작되지 않는다**. 트래픽만 빠진다. liveness와 자주 혼동한다.

### SLI / SLO / SLA + error budget
<!-- en: 2a80154a -->

| 용어 | 무엇인가 |
|---|---|
| **SLI**(Service Level Indicator) | *실제 측정값*. 예: "지난 한 시간 동안 200ms보다 빠른 요청의 비율." |
| **SLO**(Service Level Objective) | SLI에 대한 내부 *목표*. 예: "요청의 99.9%가 200ms 미만." |
| **SLA**(Service Level Agreement) | 대가(환불, 위약)가 따르는 *외부 계약*. 보통 SLO보다 느슨하다. |
| **에러 버짓(Error budget)** | `1 - SLO`. 허용되는 불안정의 양. 다 쓰면 → 위험한 변경을 멈춘다. |

### RED, USE, and the Four Golden Signals
<!-- en: 0995fac5 -->

| 방법 | 용도 | 지켜볼 것 세 가지(또는 네 가지) |
|---|---|---|
| **RED** | 요청을 처리하는 서비스. | **Rate**(초당 요청 수), **Errors**(실패한 요청), **Duration**(지연 시간). |
| **USE** | 리소스 / 큐. | **Utilization**(사용 중인 비율 %), **Saturation**(큐 길이), **Errors**(오류). |
| **Four Golden Signals**(Google SRE) | 사용자를 상대하는 모든 서비스. | **Latency**(지연 시간), **Traffic**(트래픽), **Errors**(오류), **Saturation**(포화도). |

### Cardinality and sampling
<!-- en: 0fa82f97 -->

- **높은 카디널리티** — 값의 종류가 많은 메트릭 레이블(사용자 ID, 요청 ID, 전체 URL). 고유한 조합마다 별도의 시계열이 된다. **끝없이 늘어나는 값을 레이블에 넣지 않는다.** Prometheus의 메모리가 폭발한다.
- 트레이스 **샘플링**: 대규모에서는 모든 요청을 추적할 수 없다. **head 기반** 샘플링은 시작할 때 결정하고, **tail 기반**은 트레이스를 본 뒤 결정한다(느린 것을 잡음). OTel Collector는 둘 다 지원한다.
- **구조화된 로깅**(JSON)은 조회할 수 있지만, 일반 텍스트 로그는 그렇지 않다.

## 7. FinOps

### Phases
<!-- en: 70ad825e -->

| 단계 | 모습 |
|---|---|
| **Inform**(파악) | 가시성, 태깅, 비용 배분, 대시보드. "얼마를 어디에 쓰고 있는가?" |
| **Optimize**(최적화) | 적정 크기 조정, 예약 인스턴스 / savings plan, 오토스케일링, 유휴 리소스 제거. "아무것도 망가뜨리지 않고 어떻게 덜 쓸까?" |
| **Operate**(운영) | 자동화, 거버넌스, 문화로 자리 잡은 책임. "수작업 없이 어떻게 이 상태를 유지할까?" |

### Maturity levels
<!-- en: a16c857a -->

| 수준 | 행동 |
|---|---|
| **Crawl**(기기) | 수동, 사후 대응, 즉흥적. 한 사람이 월말에 청구서를 확인한다. |
| **Walk**(걷기) | 공식화된 절차, KPI, 정기 검토. |
| **Run**(뛰기) | 자동화되어 개발 업무 흐름에 들어 있다. 비용을 지연 시간, 안정성과 나란히 중요하게 다룬다. |

### Showback vs Chargeback
<!-- en: ed104e02 -->

- **Showback** — 팀마다 비용을 보여 준다. *정보 제공만 한다*.
- **Chargeback** — 팀에 실제로 청구한다. 책임을 지게 한다.

### Kubernetes-specific cost levers
<!-- en: 7a04bb79 -->

| 수단 | 왜 중요한가 |
|---|---|
| **적정 크기 조정(Right-sizing)** | 최댓값이 아니라 현실적인 request를 설정한다. 놀고 있는 요청 용량 = 낭비된 돈. VPA가 도움이 된다. |
| **빈 패킹(Bin packing)** | 노드당 밀도가 높을수록 노드가 적게 든다. limit이 아니라 request의 영향을 받는다. |
| **Spot / 선점형 노드** | 60–90% 저렴하다. toleration + PDB로 선점에 대비한다. |
| **Cluster Autoscaler / Karpenter** | 쓰지 않는 노드에 돈을 내지 않는다. |
| **유휴 워크로드** | 한가한 시간에는 scale-to-zero(KEDA, Knative)를 쓴다. |
| **OpenCost / Kubecost로 모니터링** | 노드 지출을 namespace / 레이블 / Pod별로 배분한다. |

## 8. CNCF Landscape — quick map
<!-- en: 0894a8a5 -->

| 기능 | 프로젝트 |
|---|---|
| **컨테이너 런타임** | containerd, CRI-O |
| **오케스트레이션** | Kubernetes |
| **경량 / 엣지** | K3s, K0s, MicroK8s, KubeEdge, OpenYurt |
| **패키징** | Helm, Kustomize |
| **CNI** | Cilium, Calico, Flannel(NetworkPolicy 없음) |
| **서비스 메시** | Istio, Linkerd, Consul |
| **서비스 프록시 / API 게이트웨이** | Envoy, NGINX, Contour, Emissary |
| **스토리지 드라이버** | Rook(Ceph), Longhorn, OpenEBS, MinIO, 클라우드 CSI 드라이버 |
| **GitOps / CD** | Argo CD, Flux |
| **CI / 워크플로** | Tekton, Argo Workflows |
| **메트릭** | Prometheus, Thanos, Cortex, Mimir |
| **로깅** | Fluent Bit, Fluentd, Loki |
| **트레이싱** | Jaeger, Zipkin, Tempo, OpenTelemetry |
| **정책 / 어드미션** | OPA / Gatekeeper, Kyverno |
| **런타임 보안** | Falco |
| **이미지 보안** | cosign, sigstore, Trivy |
| **비용** | OpenCost |
| **서버리스** | Knative, KEDA, OpenFaaS |
| **서비스 디스커버리** | CoreDNS, etcd |
| **컨테이너 레지스트리** | Harbor(CNCF 졸업) |

## 9. Common exam traps (X vs Y)
<!-- en: a6f5a2c8 -->

| | 비슷해 보이지만… |
|---|---|
| **DaemonSet vs Deployment** | DaemonSet은 **노드마다 Pod 하나**를 실행한다. Deployment는 **어디서든 레플리카 N개**를 실행한다. |
| **StatefulSet vs Deployment** | StatefulSet은 **안정적인 네트워크 신원 + Pod별 스토리지**를 준다. DB / 클러스터형 앱에 쓴다. |
| **HPA vs VPA vs CA** | HPA = 메트릭에 따라 Pod **수**를 수평 조절. VPA = Pod의 **리소스 request**를 수직 조정. CA = Pod를 스케줄링할 수 없을 때 **노드 수**를 조절. **같은 메트릭에 HPA + VPA를 함께 쓰지 않는다.** |
| **HPA vs KEDA** | HPA는 리소스 메트릭 + 커스텀으로 스케일링한다. KEDA는 HPA를 감싸 **외부 이벤트 소스에 따른 scale-to-zero**를 더한다. |
| **CA vs Karpenter** | CA는 미리 정한 노드 그룹을 조절한다. Karpenter는 필요한 순간에 가장 알맞은 인스턴스 유형을 고른다. |
| **ClusterIP vs NodePort vs LoadBalancer** | 각각이 앞의 것을 완전히 포함한다. LoadBalancer ⊇ NodePort ⊇ ClusterIP. |
| **kube-proxy vs CNI** | kube-proxy는 Service에서 Pod로 가는 NAT 규칙을 **설정한다**. **CNI**는 실제 Pod 간 패킷을 나른다. 서로 다른 계층이다. |
| **Flannel vs Calico(NetworkPolicy!)** | Flannel은 Pod 네트워킹을 하지만 **혼자서는 NetworkPolicy를 강제하지 않는다.** Calico와 Cilium은 강제한다. |
| **Ingress vs Gateway API** | Ingress = 오래됨, 리소스 하나, HTTP 중심. Gateway API = 역할 분리(Gateway/HTTPRoute), 여러 프로토콜, v1.0(2023)부터 GA. |
| **kube-proxy 모드** | iptables(기본), IPVS(1.35에서 deprecated), nftables(1.33에서 GA). userspace는 오래전에 제거되었다. |
| **ConfigMap vs Secret** | 둘 다 키-값 설정을 저장한다. Secret은 base64로 인코딩될 뿐 **기본적으로 암호화되지 않는다**. 저장 시 암호화를 켜지 않으면 신뢰 수준은 ConfigMap과 같다. |
| **Volume vs PV vs PVC** | Volume = Pod 수준. PV = 클러스터 수준 리소스. PVC = PV에 대한 사용자의 요청. |
| **PVC가 Pending에 멈춤** | 거의 항상: StorageClass가 **설치되지 않은** provisioner를 가리킨다. CSI 드라이버 / 스토리지 오퍼레이터를 설치한다. |
| **ReadWriteOnce vs ReadWriteOncePod** | RWO = 노드 하나가 읽기/쓰기. RWOP = **Pod** 하나가 읽기/쓰기. |
| **레이블(Labels) vs 애너테이션(Annotations)** | **레이블**은 조회할 수 있는 셀렉터다(`app=web`). **애너테이션**은 임의의 메타데이터이며 선택에 쓸 수 없다. |
| **Init 컨테이너 vs 사이드카** | Init은 주 컨테이너 *전에* 끝까지 실행된다. 사이드카(`restartPolicy: Always`인 init 컨테이너)는 주 컨테이너와 *함께* 실행된다. |
| **Liveness vs readiness vs startup** | Liveness는 재시작한다. Readiness는 트래픽을 여닫는다. Startup은 앱의 부팅이 끝날 때까지 liveness를 미룬다. |
| **QoS 클래스** | Guaranteed(모든 곳에서 req=lim) → Burstable → BestEffort. **BestEffort가 가장 먼저 OOM-kill된다.** |
| **Counter vs Gauge vs Histogram vs Summary** | Counter는 올라가기만 한다. Gauge는 양쪽으로 움직인다. Histogram은 서버에서 합친다(분산 환경에 좋음). Summary는 클라이언트에서 분위수를 계산한다(합쳐지지 않음). |
| **SLI vs SLO vs SLA** | SLI = 측정값. SLO = 내부 목표. SLA = 외부 계약. |
| **RED vs USE** | RED는 요청을 처리하는 서비스용(Rate/Errors/Duration). USE는 리소스용(Utilization/Saturation/Errors). |
| **Helm vs Kustomize** | Helm = 템플릿 + 차트 패키징. Kustomize = 순수 YAML 위의 오버레이. |
| **GitOps push vs pull** | GitOps는 **pull** 기반이다. 클러스터 안의 에이전트가 Git을 지켜본다. Push는 클러스터 밖에 자격 증명을 둔 일반 CD다. |
| **Git 변경을 모니터링하는 도구** | **Flux** 또는 **Argo CD**(둘 다 정답). Terraform은 GitOps가 아니라 push 기반 IaC다. Tekton은 CI다. |
| **GitOps 네 가지 원칙** | 선언적, 버전 관리 & 불변, 자동으로 pull, 계속 조정. (OpenGitOps.) |
| **CI/CD vs IaC vs GitOps** | CI/CD는 **앱 아티팩트**를 내보낸다(Jenkins, Tekton). IaC는 **인프라**를 프로비저닝한다(Terraform, Pulumi, Crossplane). GitOps는 **클러스터 상태**를 Git에 맞춘다(Argo CD, Flux). 바꾸는 대상이 다르다. |
| **Tekton은…** | Kubernetes 네이티브 **CI 파이프라인 프레임워크**. 파이프라인/태스크가 CRD다. 앱을 빌드하고 테스트한다. **GitOps도 아니고** IaC도 아니다. |
| **Terraform은…** | **IaC**. 클라우드 인프라를 프로비저닝한다. 기본은 push 기반. 클러스터 안의 조정기로 감싸지 않는 한 **GitOps가 아니다**. |
| **CD vs CD** | Continuous *Delivery* — 배포할 수 있는 상태, 사람이 버튼을 누른다. Continuous *Deployment* — 자동. |
| **containerd vs runc** | containerd는 **고수준**(이미지 pull, 수명 주기). runc는 **저수준**(컨테이너 생성). containerd가 runc를 쓴다. |
| **runc vs runsc** | `runc` = **저수준** OCI 런타임의 참조 구현(네임스페이스/cgroups 생성). `runsc` = **gVisor의** 샌드박스 런타임(사용자 공간 커널). 계층이 다르다. |
| **gVisor vs Kata** | gVisor = 사용자 공간 커널(시스템 콜을 가로챔). Kata = 컨테이너마다 가벼운 VM. 둘 다 **샌드박스 런타임**이며 "추가적인 샌드박스 격리를 제공하는 묶음"의 답이다. |
| **cgroups vs 런타임** | cgroups는 리소스 제한을 위한 **Linux 커널 기능**이지 런타임이 *아니다*. 런타임이 cgroups를 *사용한다*. |
| **Knative Serving vs Eventing** | Serving = HTTP scale-to-zero. Eventing = CloudEvents를 쓰는 pub/sub. |
| **서비스 메시 구성 요소** | **서비스 프록시**(데이터 플레인 / 사이드카, Envoy 등) + **컨트롤 플레인**(istiod 등). "데이터 플레인 + 런타임 플레인"이 아니다. "트레이싱 + 로그 저장소"도 아니다. |
| **YAML 필수 필드** | **`apiVersion`, `kind`, `metadata`**(대부분 `spec`도). `namespace`는 최상위가 아니라 metadata **안에** 있다. `data`는 ConfigMap/Secret에만 있다. |
| **초기 namespace** | **`default`, `kube-system`, `kube-public`, `kube-node-lease`**, 정확히 네 개. `kube-default`가 아니다. `system`이 아니다. `kube-main` / `kube-primary`는 함정 보기다. |
| **Split brain 방어** | **합의 프로토콜**(Raft, Paxos, ZAB): 정족수 기반 동의. 복제도, 롤링 업데이트도, StatefulSet도 아니다. etcd는 **Raft**, ZooKeeper는 **ZAB**를 쓴다. |
| **복제 vs 합의** | 데이터 복제는 합의가 **아니다**. 정족수가 동의한 쓰기 순서가 없으면 split brain으로 갈라진다. 합의 = 정족수 + 리더. |
| **etcd HA 크기** | **홀수이고 ≥ 3**(보통 3 또는 5). 짝수는 장애 허용을 늘리지 않고 동률 상황만 나빠진다. |
| **LoadBalancer external-IP가 Pending에 멈춤** | **Cloud Controller Manager**가 처리하지 못하고 있다(없음, IAM 없음, 할당량, MetalLB 없는 베어메탈 클러스터). "Load Balancer Manager"는 지어낸 이름이다. |
| **Showback vs Chargeback** | Showback은 청구서를 보여 준다. Chargeback은 돈을 걷는다. |
| **Sandbox / Incubating / Graduated** | Sandbox = 실험적. Incubating = 프로덕션에서 사용됨. Graduated = 성숙 + 감사 완료. |
| **PSP vs PSA** | PSP는 1.25에서 제거되었다. **PSA가** namespace 레이블 방식으로 **대체했다**. |
| **PodDisruptionBudget이 막는 것은…** | **자발적** 축출만(drain, 오토스케일러 축소). 노드 장애는 아니며 롤링 업데이트도 제한하지 않는다. |
| **K3s vs 일반 K8s** | K3s = 바이너리 하나, 아주 작은 크기, IoT / 엣지 / 개발용. 기본 CNI는 Flannel이고 NetworkPolicy 컨트롤러가 내장되어 있다. |
| **K3s vs K3d** | **K3s**는 가벼운 Kubernetes *배포판*이다. **K3d**는 Docker 컨테이너 안에서 K3s 클러스터를 실행하는 도구다(로컬 개발 / CI용). K3s는 클러스터, K3d는 래퍼다. |
| **서비스 디스커버리: DNS vs 환경 변수** | **DNS(CoreDNS)** 가 표준이다. Pod는 `<svc>.<ns>.svc.cluster.local`을 ClusterIP로 해석한다. **환경 변수**(`<SVC>_SERVICE_HOST/PORT`)는 오래된 대체 수단이며 **Pod가 시작될 때 있던 Service만 본다**. |
| **DNS의 Headless Service** | 가상 IP 하나가 아니라 **Pod IP**를 직접 반환한다. StatefulSet이 각 Pod를 이름으로 부를 때 쓴다. |
| **CoreDNS vs kube-dns** | **CoreDNS**가 1.13부터 기본이다. kube-dns는 예전 것이다. |
| **OpenShift vs K3s vs RKE vs k1s** | **K3s**가 **IoT / 엣지**용 가벼운 K8s 배포판이다. OpenShift는 Red Hat의 모든 기능을 갖춘 플랫폼이다. RKE는 Rancher의 전통적인 설치 도구다(K3s보다 무거움). "k1s"는 없다. 함정 보기다. |
| **OPA + Rego** | OPA 정책은 (Python/YAML이 아니라) **Rego**로 작성한다. OPA는 Kubernetes **밖에서도** 동작한다(Terraform, CI, Envoy). `opa test` / `conftest`로 정책을 **로컬에서 테스트**할 수 있다. |
| **안정 API vs 베타 API 제거** | GA 버전은 **같은 메이저 버전 안에서 제거되지 않는다**. 베타: deprecated된 뒤 9개월 또는 마이너 릴리스 3번 중 더 긴 쪽. |

## 10. kubectl cheat sheet

### The four-part syntax
<!-- en: 395ec1eb -->

```
kubectl [COMMAND] [TYPE] [NAME] [FLAGS]
```

| 자리 | 무엇인가 | 예 |
|---|---|---|
| **COMMAND** | 작업. | `get`, `apply`, `delete`, `describe`, `logs`, `exec`, `rollout`, `scale`, `port-forward`, `auth`, `top`, `debug`, `cp`, `expose`, `run`, `label`, `annotate`, `patch`, `edit`, `diff`, `kustomize`, `proxy`. |
| **TYPE** | 리소스 종류. | `pods`, `deployments`, `svc`, `cm`. |
| **NAME** | 특정 리소스(생략하면 전체). | `web`, `kube-dns`. **이름은 대소문자를 구분한다.** |
| **FLAGS** | 선택적 옵션. 긴 형식 `--server`, 짧은 형식 `-s`. | `-n prod`, `-o yaml`, `--watch`, `--dry-run=client`. |

**`kubectl`은 기본적으로 `$HOME/.kube/config`에서 설정을 읽는다.** `--kubeconfig`나 `KUBECONFIG`로 바꾼다.

### Resource abbreviations — the ones that get tested
<!-- en: 55ebe0c9 -->

대부분의 리소스에는 짧은 이름이 있다. 자주 쓰는 것을 외운다. 시험 문제가 쓰는 바로 *그* 철자다.

| 리소스 | 짧은 이름 | 리소스 | 짧은 이름 |
|---|---|---|---|
| pods | **`po`** | persistentvolumes | **`pv`** |
| deployments | **`deploy`** | persistentvolumeclaims | **`pvc`** |
| services | **`svc`** | storageclasses | **`sc`** |
| replicasets | **`rs`** | statefulsets | **`sts`** |
| daemonsets | **`ds`** | cronjobs | **`cj`** |
| namespaces | **`ns`** | nodes | **`no`** |
| configmaps | **`cm`** | secrets | (짧은 이름 없음 — `secrets`) |
| serviceaccounts | **`sa`** | endpoints | **`ep`** |
| ingresses | **`ing`** | ingressclasses | (짧은 이름 없음) |
| networkpolicies | **`netpol`** | poddisruptionbudgets | **`pdb`** |
| customresourcedefinitions | **`crd`** | events | **`ev`** |
| resourcequotas | **`quota`** | limitranges | **`limits`** |
| horizontalpodautoscalers | **`hpa`** | priorityclasses | **`pc`** |
| replicationcontrollers | **`rc`**(예전 것) | certificatesigningrequests | **`csr`** |
| componentstatuses | **`cs`**(deprecated) | jobs | (짧은 이름 없음) |

**TRAPS:**
- **PSP(PodSecurityPolicy)는 1.25에서 제거되었다.** 오래된 목록에는 아직 나오지만, 현대 클러스터에서는 `kubectl get psp`를 쓸 수 없다. Pod Security Admission(PSA)이 대체했다.
- 짧은 이름이 있을 것 같지만 없는 객체도 있다: `secrets`, `jobs`, `ingressclasses`, `roles`, `rolebindings`, `clusterroles`, `clusterrolebindings`. 그냥 전체를 쓴다.
- **이름은 대소문자를 구분한다.** `kubectl get pod Web`은 `web`과 일치하지 않는다.

### Frequently-tested commands and what they do
<!-- en: ab274672 -->

| 명령 | 왜 중요한가 |
|---|---|
| `kubectl get pods -o wide` | Pod IP와 할당된 노드를 보여 준다. "어디서 실행되고 있지?"의 첫 단계. |
| `kubectl describe <resource>` | **Events**를 보여 준다. "이 Pod는 왜 시작되지 않지?"를 볼 바로 *그* 곳(이미지 pull 실패, 스케줄링 실패, OOMKilled). |
| `kubectl logs <pod> [-c container] [-f] [--previous]` | 앱 로그. *비정상 종료된* 컨테이너에는 `--previous`. |
| `kubectl exec -it <pod> -- sh` | 실행 중인 컨테이너 안으로 들어간다. |
| `kubectl explain <resource>[.field]` | API에서 바로 가져온 필드별 문서. 예: `kubectl explain pod.spec.containers`. |
| `kubectl top node` / `kubectl top pod` | 실시간 CPU/메모리(`metrics-server` 필요). |
| `kubectl rollout status deploy/<name>` | 롤아웃을 지켜본다. |
| `kubectl rollout undo deploy/<name>` | 한 리비전 전으로 롤백한다. |
| `kubectl rollout history deploy/<name>` | 롤백할 수 있는 리비전 목록. |
| `kubectl scale deploy/<name> --replicas=5` | 명령형 스케일링. |
| `kubectl apply -f file.yaml` | 선언적 적용. |
| `kubectl apply -k overlays/prod` | Kustomize 오버레이. |
| `kubectl get events --sort-by=.lastTimestamp` | 현재 namespace의 이벤트 시간순 목록(전체는 `-A` 추가). |
| `kubectl config view` / `kubectl config use-context <ctx>` | kubeconfig 컨텍스트를 보고 / 바꾼다. |
| `kubectl auth can-i <verb> <resource>` | RBAC 권한을 테스트한다. 예: `kubectl auth can-i delete pods --as=jane`. |
| `kubectl debug <pod> --image=<img>` | 임시 디버그 컨테이너를 붙인다(1.25+). |
| `kubectl port-forward svc/<name> 8080:80` | 임시 테스트용으로 Service까지 로컬 터널을 만든다. |
| `kubectl drain <node>` | PDB를 지키는 자발적 축출(점검 전에 사용). |
| `kubectl cordon <node>` / `uncordon` | 노드를 스케줄링 불가로 / 다시 가능으로 표시한다. |
| `kubectl label <res> <k>=<v>` / `--overwrite` | 레이블을 추가하거나 바꾼다. |
| `kubectl get ns` / `kubectl create ns <name>` | Namespace 작업. |

**공식 참고 문서:** 모든 플래그가 있는 전체 명령 목록은 [kubernetes.io/docs/reference/generated/kubectl/kubectl-commands](https://kubernetes.io/docs/reference/generated/kubectl/kubectl-commands)에 있다. 위 표는 그중 시험에 잘 나오는 부분이다.

## 11. The morning-of read
<!-- en: be4f2feb -->

10분밖에 없다면:

1. **요청 흐름:** Authn → Authz → Mutating → Validating → etcd. Mutating이 Validating *보다 먼저*.
2. **스케줄러:** 필터링한 다음 점수 계산.
3. **dockershim은 1.24에서 제거되었다.** 기본 런타임은 **containerd**.
4. **kube-proxy는 Service NAT를 설정한다. CNI는 Pod 간 패킷을 나른다.** 서로 다른 계층.
5. **CNI + NetworkPolicy:** **Flannel은 NetworkPolicy를 강제하지 않는다(NOT).** Calico/Cilium/AWS-VPC-CNI는 강제한다.
6. **PSA 프로필:** Privileged, Baseline, Restricted. **모드:** enforce, audit, warn. PSP는 1.25부터 없다.
7. **Service 타입은 쌓인다:** ClusterIP ⊂ NodePort ⊂ LoadBalancer. ExternalName = CNAME. Headless = `clusterIP: None`.
8. **EndpointSlice가 Endpoints를 대체했다.** Gateway API는 v1.0(2023)부터 GA. nftables kube-proxy는 1.33에서 GA, IPVS는 1.35에서 deprecated.
9. **사이드카 컨테이너는 1.33에서 GA**(init 컨테이너에 `restartPolicy: Always`).
10. **Liveness는 재시작한다. Readiness는 트래픽을 여닫는다. Startup은 liveness를 미룬다.**
11. **HPA = Pod 수. VPA = Pod 리소스 request. CA = 노드 수. KEDA = 이벤트에 따른 scale-to-zero. Karpenter = 필요한 순간의 노드 프로비저닝.** 같은 메트릭에 HPA + VPA를 함께 쓰지 않는다.
12. **QoS 클래스:** Guaranteed(모든 곳에서 req=lim), Burstable, BestEffort. **BestEffort가 가장 먼저 OOM-kill된다.**
13. **PVC가 Pending?** 가장 유력한 원인: provisioner / CSI 드라이버가 설치되어 있지 않다. 스토리지 드라이버는 클러스터 관리자가 설치하는 **오퍼레이터**로 제공된다.
14. **PDB는 자발적 축출만 막는다**(drain, 오토스케일러 축소). 노드 장애나 롤링 업데이트는 아니다.
15. **Prometheus 타입:** **Counter**(올라가기만), **Gauge**(올라가고 내려감), **Histogram**(서버에서 분위수 계산, 합칠 수 있음), **Summary**(클라이언트에서 분위수 계산, 합쳐지지 않음). 분산 시스템에서는 **Histogram > Summary**.
16. **GitOps는 pull 기반이다.** Argo CD, Flux. CD-Delivery(사람이 버튼) vs CD-Deployment(자동).
17. **12-Factor:** 설정은 환경 변수에, 프로세스는 stateless, 로그는 스트림으로, 빠른 시작 + 우아한 종료.
18. **FinOps:** Inform → Optimize → Operate. Crawl → Walk → Run.
19. **CNCF 성숙도:** Sandbox → Incubating → Graduated.
20. **K8s deprecation 정책:** GA API 버전은 **같은 메이저 버전 안에서 제거되지 않는다**. 베타: deprecated된 뒤 9개월 또는 마이너 릴리스 3번 중 더 긴 쪽. 알파 = 보장 없음.
21. **개방형 표준:** OCI(이미지, 런타임, 배포), CRI, CNI, CSI.
22. **런타임 계층 + 바이너리 이름:** `containerd` / `crio`(고수준), `runc` / `crun`(저수준), **`runsc`(gVisor) / `kata`**(샌드박스). `cgroups`는 런타임이 아니라 커널 기능이다.
23. **이미지 공급망:** **cosign**은 서명, **Trivy**는 검사, **SBOM**은 재료 목록, **Kyverno/Gatekeeper**는 어드미션에서 강제.
24. **런타임 보안:** **Falco**(시스템 콜 이상 감지), seccomp `RuntimeDefault`, capability를 모두 제거(drop ALL)하고 필요한 것만 추가, `runAsNonRoot: true`.
25. **Knative Serving = HTTP scale-to-zero. Knative Eventing = CloudEvents pub/sub.** KEDA = 이벤트 기반 오토스케일러.
26. **SLI = 측정값. SLO = 내부 목표. SLA = 외부 계약.** 에러 버짓 = `1 - SLO`.
27. 서비스에는 **RED**(Rate/Errors/Duration). 리소스에는 **USE**(Utilization/Saturation/Errors). **Four Golden Signals** = Latency, Traffic, Errors, Saturation.
28. **카디널리티가 높은 레이블은 Prometheus를 터뜨린다.** 사용자/요청 ID를 레이블에 넣지 않는다.
29. **서비스 디스커버리:** **CoreDNS**(표준, 1.13부터): Pod는 `<svc>.<ns>.svc.cluster.local`을 ClusterIP로 해석한다. **환경 변수**는 Pod가 시작될 때 있던 Service만 보는 대체 수단이다. **Headless** Service는 DNS에서 VIP가 아니라 Pod IP를 반환한다.
30. **서비스 메시 = 서비스 프록시(데이터 플레인 / 사이드카) + 컨트롤 플레인.** "런타임 플레인"이 아니다. 메시는 mTLS, 재시도, 서킷 브레이킹, 트래픽 제어를 더하며 CNI를 대체하지 않는다.
31. **모든 K8s 객체에는 `apiVersion`, `kind`, `metadata`가 필요하다**(보통 `spec`도). `namespace`는 최상위가 아니라 `metadata`의 하위 필드다. `data`는 ConfigMap / Secret에만 있다.
32. **내장 namespace 네 개:** `default`, `kube-system`, `kube-public`, `kube-node-lease`. `kube-default`가 아니다. `system`이 아니다. `kube-main` / `kube-primary`는 없다.
33. **Split brain 방어 = 합의 프로토콜**(Raft / Paxos / ZAB). etcd는 **Raft**를 쓰고 정족수를 위해 홀수 개(3, 5, 7)의 노드로 운영한다. 복제만으로는 합의가 아니다.
34. **LoadBalancer Service가 Pending에 멈춤** → **Cloud Controller Manager**가 처리하지 못하고 있다(없음, 클라우드 IAM 없음, 할당량 초과, MetalLB 없는 베어메탈). CCM의 하위 컨트롤러 세 개: Service(클라우드 LB 프로비저닝), Node(수명 주기), Route(클라우드 라우트).
35. **GitOps:** Git이 진실 공급원 + 클러스터 안의 에이전트가 조정. **Flux**와 **Argo CD** 모두 git을 모니터링하고 변경을 적용한다. Terraform / Tekton / kubectl apply를 실행하는 Jenkins는 GitOps가 **아니다**.
36. **CI/CD vs IaC vs GitOps:** 바꾸는 대상이 다르다. CI/CD는 **앱**을 내보낸다(Jenkins, Tekton). IaC는 **인프라**를 프로비저닝한다(Terraform, Pulumi, Crossplane). GitOps는 **클러스터 상태**를 Git에 맞춘다(Argo CD, Flux). 셋 다 Git을 진실 공급원으로 쓰므로 그것은 차이가 아니다.
37. **kubectl 문법:** `kubectl [COMMAND] [TYPE] [NAME] [FLAGS]`. 기본적으로 `$HOME/.kube/config`를 읽는다. 이름은 대소문자를 구분한다. 자주 쓰는 짧은 이름: `po`, `deploy`, `svc`, `pvc`, `pv`, `cm`, `sa`, `ns`, `no`, `ds`, `sts`, `ing`, `netpol`, `pdb`, `sc`, `crd`. 참고: kubernetes.io/docs/reference/generated/kubectl/kubectl-commands.
38. **K3s / KubeEdge**가 **IoT / 엣지**용 K8s 배포판이다.
39. **OPA** 정책은 (Python이 아니라) **Rego**로 작성한다. K8s에서는 **Gatekeeper**로 감싸며, K8s 밖에서도 동작하고, 게시하기 전에 로컬에서 테스트할 수 있다.
40. **모든 보기를 읽는다.** 두 답이 비슷하면 보통 더 구체적인 쪽이 정답이다.

행운을 빈다. 🚀
