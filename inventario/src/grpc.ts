import path from "node:path"
import * as grpc from "@grpc/grpc-js"
import * as protoLoader from "@grpc/proto-loader"

const GRPC_PORT = Number(process.env.GRPC_PORT??50051);

const definicion = protoLoader.loadSync(path.join(__dirname,"../proto/inventario.proto"),{
keepCase: true,
defaults: true,
});

const paquete = grpc.loadPackageDefinition(definicion) as any;

interface SolicitudStock{
    sku:string;
}

interface Stock{
    sku:string;
    disponible:number;
}

const esperar = (ms:number) =>
    new Promise <void> ((r) => setTimeout(r,ms));

export function iniciarGrpc(stock: Map<string,number>, retardoMS: number){
    async function consultarStock(
        call: grpc.ServerUnaryCall<SolicitudStock, Stock>,
        callback: grpc.sendUnaryData<Stock>,
    ){
        if (retardoMS > 0) await esperar(retardoMS);
        const sku = call.request.sku;
        const disponible = stock.get(sku);
        if(disponible === undefined){
            callback({code:grpc.status.NOT_FOUND,details: "sku no encontrado" +sku});
            return;
        }
        callback(null,{sku, disponible});
    }
    async function reservar(
        call: grpc.ServerUnaryCall<{sku: string; cantidad: number}, {sku: string; reservado: number; restante: number}>,
        callback: grpc.sendUnaryData<{sku: string; reservado: number; restante: number}>,
    ) {
        if (retardoMS > 0) await esperar(retardoMS);
        const {sku, cantidad} = call.request;
        if (!Number.isInteger(cantidad) || cantidad <= 0) {
            callback({code: grpc.status.INVALID_ARGUMENT, details: "La cantidad debe ser un entero mayor que 0"});
            return;
        }
        const disponible = stock.get(sku);
        if (disponible === undefined) {
            callback({code: grpc.status.NOT_FOUND, details: `SKU no encontrado: ${sku}`});
            return;
        }
        if (disponible < cantidad) {
            callback({code: grpc.status.FAILED_PRECONDITION, details: `Stock insuficiente: disponible ${disponible}, solicitado ${cantidad}`});
            return;
        }
        const restante = disponible - cantidad;
        stock.set(sku, restante);
        callback(null, {sku, reservado: cantidad, restante});
    }
    const servidor = new grpc.Server();
    servidor.addService(paquete.inventario.Inventario.service,{
        ConsultarStock:consultarStock,
        Reservar: reservar,
    });

    servidor.bindAsync(`0.0.0.0:${GRPC_PORT}`,grpc.ServerCredentials.createInsecure(),
        (err) => {
            if(err) throw err;
            console.log("grpc de inventario en puerto "+ GRPC_PORT)
        }
    );
}
